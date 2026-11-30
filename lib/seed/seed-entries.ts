import { sql } from "drizzle-orm";

import { entries, type NewEntry } from "../db/schema";
import type { SeedDb } from "../db/client";
import { validateSeedRecord } from "./validate";
import type { SeedRecord } from "./types";

/**
 * Core seed logic: validate every record, then write the whole dataset in a
 * single transaction — all-or-nothing.
 *
 * This module holds the logic shared by the CLI entry point (`scripts/seed.ts`)
 * and the integration tests, so both run the exact same code path rather than
 * the tests shelling out to the CLI.
 *
 * Validation runs completely BEFORE any transaction is opened. If ANY record
 * is invalid, nothing is written and `seedEntries` throws a `SeedValidationError`
 * carrying every invalid record's index and field-level errors. One invalid
 * record blocks the entire seed — no record is ever skipped.
 *
 * ## Safety model (destructive replacement is OPT-IN)
 *
 * The seed has two modes, selected by the `replace` option:
 *
 *   - **Default (`replace: false`, the safe mode):** NEVER deletes. The
 *     function first checks whether `entries` already holds any rows. If the
 *     table is non-empty it writes NOTHING (no delete, no insert) and throws a
 *     `SeedRefusedError` so the caller can surface a clear message and exit
 *     non-zero. If the table is empty it simply inserts the dataset (no delete
 *     is needed).
 *
 *   - **`replace: true` (destructive, opt-in):** validates ALL records first
 *     (still validate-all-then-write-all-or-nothing); then, in a SINGLE
 *     transaction, deletes every existing `entries` row and inserts the new
 *     dataset. A failure anywhere rolls back BOTH the delete and the insert, so
 *     the table is never left empty or partially populated. If any record is
 *     invalid, validation fails before the transaction opens and nothing is
 *     deleted or inserted.
 */

/** One record that failed validation, with its position and messages. */
export interface InvalidSeedRecord {
  index: number;
  errors: string[];
}

/** Thrown when one or more input records fail validation. No rows are written. */
export class SeedValidationError extends Error {
  readonly invalid: InvalidSeedRecord[];

  constructor(invalid: InvalidSeedRecord[]) {
    super(
      `Seed aborted: ${invalid.length} invalid record(s). No rows were written.`,
    );
    this.name = "SeedValidationError";
    this.invalid = invalid;
  }
}

/**
 * Thrown in the default (safe) mode when `entries` already contains rows.
 * Signals that the seed refused to touch a non-empty table. Zero rows are
 * written (no delete, no insert). Re-run with `replace: true` (`--replace`) to
 * replace the existing data.
 */
export class SeedRefusedError extends Error {
  readonly existingCount: number;

  constructor(existingCount: number) {
    super(
      `Refusing to seed: entries already contains ${existingCount} row(s). ` +
        `Re-run with --replace to replace them.`,
    );
    this.name = "SeedRefusedError";
    this.existingCount = existingCount;
  }
}

export interface SeedOptions {
  db: SeedDb;
  /**
   * Destructive replacement switch. Defaults to `false` (safe mode).
   *
   * - `false` (default): never deletes. Refuses with `SeedRefusedError` if
   *   `entries` already has rows; inserts only when the table is empty.
   * - `true`: in one transaction, delete all existing rows then insert the new
   *   dataset (atomic replace).
   */
  replace?: boolean;
}

export interface SeedResult {
  validated: number;
  inserted: number;
  /** Rows deleted during a `replace` run; always 0 in the default mode. */
  deleted: number;
  /** Which mode ran, for clear CLI/test reporting. */
  mode: "insert" | "replace";
}

/**
 * Map one validated `SeedRecord` (snake_case, JSON shape) onto a Drizzle
 * `NewEntry` (camelCase columns).
 *
 * Optional fields that are absent or explicitly `null` in the seed record are
 * mapped to `null` so Postgres stores SQL NULL (not an empty string and not
 * the text "null"): `neighborhood`, `tags`, `latitude`, `longitude`,
 * `eligibility_notes`. `stage_eligibility` and `tags` map to Postgres `text[]`
 * columns and are passed as arrays. `last_verified_at` is an ISO date string
 * and is parsed into a `Date` so Drizzle stores it as `timestamptz`.
 * `created_at` / `updated_at` are intentionally omitted so the database
 * `DEFAULT now()` applies.
 */
export function mapSeedRecordToEntry(record: SeedRecord): NewEntry {
  return {
    programName: record.program_name,
    organizationName: record.organization_name,
    description: record.description,
    category: record.category,
    stageEligibility: record.stage_eligibility,
    costClassification: record.cost_classification,
    borough: record.borough,
    neighborhood: nullish(record.neighborhood),
    tags: nullish(record.tags),
    latitude: nullish(record.latitude),
    longitude: nullish(record.longitude),
    eligibilityNotes: nullish(record.eligibility_notes),
    applicationStatus: record.application_status,
    deadlineType: record.deadline_type,
    applicationDeadline: record.application_deadline
      ? new Date(record.application_deadline)
      : null,
    directNextStepUrl: nullish(record.direct_next_step_url),
    scheduleSummary: record.schedule_summary,
    deliveryFormat: record.delivery_format,
    compensationSummary: record.compensation_summary,
    websiteUrl: record.website_url,
    sourceOrgName: record.source_org_name,
    sourceUrl: record.source_url,
    lastVerifiedAt: new Date(record.last_verified_at),
  };
}

/**
 * Validate all records, then write them (all-or-nothing). Destructive
 * replacement is opt-in via `options.replace`.
 *
 * @throws {SeedValidationError} if any record is invalid (no rows written).
 * @throws {SeedRefusedError} in the default mode when `entries` already has
 *   rows (no rows written — nothing is deleted or inserted).
 * @throws on any database error during the transaction (transaction rolls
 *   back, so no rows are written).
 */
export async function seedEntries(
  records: unknown[],
  options: SeedOptions,
): Promise<SeedResult> {
  const { db, replace = false } = options;

  // --- Phase 1: validate EVERYTHING before touching the database -----------
  // This runs first in BOTH modes, so an invalid record always blocks the
  // seed (and, under --replace, prevents the delete) before any write.
  const valid: SeedRecord[] = [];
  const invalid: InvalidSeedRecord[] = [];

  records.forEach((record, index) => {
    const result = validateSeedRecord(record);
    if (result.valid) {
      valid.push(result.data);
    } else {
      invalid.push({ index, errors: result.errors });
    }
  });

  if (invalid.length > 0) {
    // Abort before opening any transaction — nothing is written.
    throw new SeedValidationError(invalid);
  }

  const rows = valid.map(mapSeedRecordToEntry);

  if (replace) {
    // --- Destructive replace: delete + insert in ONE transaction -----------
    // A failure anywhere rolls back BOTH statements, so the table is never
    // left empty or partially populated.
    let deleted = 0;
    await db.transaction(async (tx) => {
      const del = await tx.delete(entries).returning({ id: entries.id });
      deleted = del.length;
      if (rows.length > 0) {
        await tx.insert(entries).values(rows);
      }
    });

    return {
      validated: valid.length,
      inserted: rows.length,
      deleted,
      mode: "replace",
    };
  }

  // --- Default (safe) mode: never delete; refuse a non-empty table ---------
  const existingCount = await countEntries(db);
  if (existingCount > 0) {
    // Nothing is written — no delete, no insert.
    throw new SeedRefusedError(existingCount);
  }

  // Table is empty: a plain insert is safe (no delete needed). Still wrapped in
  // a transaction for all-or-nothing insert semantics.
  await db.transaction(async (tx) => {
    if (rows.length > 0) {
      await tx.insert(entries).values(rows);
    }
  });

  return {
    validated: valid.length,
    inserted: rows.length,
    deleted: 0,
    mode: "insert",
  };
}

/** Count rows currently in `entries`. */
async function countEntries(db: SeedDb): Promise<number> {
  const result = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(entries);
  return result[0]?.c ?? 0;
}

/**
 * Normalize an optional seed value to `null` when it is absent/`undefined` or
 * already `null`, so it maps to SQL NULL. A present value is passed through
 * unchanged.
 */
function nullish<T>(value: T | null | undefined): T | null {
  return value === undefined || value === null ? null : value;
}
