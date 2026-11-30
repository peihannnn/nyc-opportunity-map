import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { inArray, sql } from "drizzle-orm";

import { createDbClient } from "../lib/db/client";
import { entries } from "../lib/db/schema";
import {
  SeedRefusedError,
  SeedValidationError,
  mapSeedRecordToEntry,
  seedEntries,
} from "../lib/seed/seed-entries";
import type { SeedRecord } from "../lib/seed/types";

/**
 * Integration tests for the seed SAFETY logic (Task 7 safety fix).
 *
 * These run against the REAL local Supabase Postgres via the standalone
 * Drizzle client (`lib/db/client.ts`).
 *
 * ## Isolation / cleanup strategy
 *
 * The safety behavior under test is specifically about how the seed treats a
 * NON-EMPTY `entries` table, so these tests must control the whole table
 * rather than work on a delta of pre-existing rows. Each test therefore starts
 * from a known clean state: `beforeEach` empties `entries`. `afterAll` then
 * restores the table to the 10 development records (`data/seed.dev.json`) via
 * an explicit `replace` seed, so the suite leaves the DB in the same 10-row
 * state the rest of the project expects. The connection is closed last.
 *
 * Because `beforeEach` clears the table, running this suite is destructive to
 * local `entries` data for the duration of the run — acceptable for the local
 * dev database these tests are designed for, and the final state is restored.
 */

const { db, client } = createDbClient();

/** Count current rows in `entries`. */
async function countEntries(): Promise<number> {
  const rows = await db.select({ c: sql<number>`count(*)::int` }).from(entries);
  return rows[0]?.c ?? 0;
}

/** Return every current entry id, sorted, for stable set comparisons. */
async function allEntryIds(): Promise<string[]> {
  const rows = await db.select({ id: entries.id }).from(entries);
  return rows.map((r) => r.id).sort();
}

/** Load the 10-record development dataset from disk. */
function loadDevSeed(): SeedRecord[] {
  const path = resolve(process.cwd(), "data/seed.dev.json");
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  return parsed as SeedRecord[];
}

/** A fully valid, self-contained seed record for pre-populating the table. */
function markerRecord(suffix: string): SeedRecord {
  return {
    program_name: `Marker Program ${suffix} (seed.test)`,
    organization_name: "Seed Test Org",
    description: "A pre-existing row inserted by the seed safety test.",
    category: "Learning Programs",
    stage_eligibility: ["High School"],
    cost_classification: "Free",
    borough: "Brooklyn",
    application_status: "Open",
    deadline_type: "Rolling",
    schedule_summary: "Weekday evenings",
    delivery_format: "Hybrid",
    compensation_summary: "Not applicable",
    website_url: `https://example.org/seed-test/${suffix}`,
    source_org_name: "Seed Test Org",
    source_url: `https://example.org/seed-test/${suffix}/source`,
    last_verified_at: "2026-01-15",
  };
}

/** Empty the whole table (used only by the test harness, never by seed logic). */
async function emptyEntries(): Promise<void> {
  await db.delete(entries);
}

beforeEach(async () => {
  await emptyEntries();
});

afterAll(async () => {
  // Restore the canonical 10 dev rows so the DB is left as the project expects.
  await emptyEntries();
  await seedEntries(loadDevSeed(), { db, replace: true });
  await client.end();
});

describe("seedEntries — safety: invalid input writes zero rows", () => {
  it("throws SeedValidationError and writes nothing under replace=true when one record is invalid", async () => {
    // Pre-populate so we can prove the (would-be) delete never happened.
    await seedEntries([markerRecord("pre-a"), markerRecord("pre-b")], {
      db,
      replace: true,
    });
    const before = await allEntryIds();
    expect(before.length).toBe(2);

    const records = loadDevSeed();
    const corrupted = records.map((r, i) =>
      i === 3 ? { ...r, website_url: "not a valid url" } : r,
    );

    await expect(
      seedEntries(corrupted, { db, replace: true }),
    ).rejects.toBeInstanceOf(SeedValidationError);

    // Atomicity under replace: validation failed first, so the delete never ran.
    const after = await allEntryIds();
    expect(after).toEqual(before);
  });

  it("throws SeedValidationError and writes nothing in default mode when one record is invalid", async () => {
    // Empty table (beforeEach). With an invalid record, nothing may be inserted.
    const records = loadDevSeed();
    const corrupted = records.map((r, i) =>
      i === 0 ? { ...r, category: "Not A Category" } : r,
    );

    await expect(seedEntries(corrupted, { db })).rejects.toBeInstanceOf(
      SeedValidationError,
    );

    expect(await countEntries()).toBe(0);
  });
});

describe("seedEntries — safety: default mode preserves existing rows and refuses", () => {
  it("refuses with SeedRefusedError and leaves pre-existing rows untouched", async () => {
    // Pre-populate the table with known rows.
    await seedEntries(
      [markerRecord("keep-1"), markerRecord("keep-2"), markerRecord("keep-3")],
      { db, replace: true },
    );
    const before = await allEntryIds();
    expect(before.length).toBe(3);

    // Default mode (replace=false) with VALID records must refuse — no delete,
    // no insert — because the table is non-empty.
    await expect(seedEntries(loadDevSeed(), { db })).rejects.toBeInstanceOf(
      SeedRefusedError,
    );

    // Same count, same ids: nothing deleted, nothing inserted.
    const after = await allEntryIds();
    expect(after).toEqual(before);
    expect(after.length).toBe(3);
  });

  it("the SeedRefusedError reports the existing row count", async () => {
    await seedEntries([markerRecord("count-1"), markerRecord("count-2")], {
      db,
      replace: true,
    });

    await expect(seedEntries(loadDevSeed(), { db })).rejects.toMatchObject({
      name: "SeedRefusedError",
      existingCount: 2,
    });
  });

  it("default mode inserts into an EMPTY table (no delete needed)", async () => {
    // beforeEach already emptied the table.
    expect(await countEntries()).toBe(0);

    const result = await seedEntries(loadDevSeed(), { db });

    expect(result.mode).toBe("insert");
    expect(result.deleted).toBe(0);
    expect(result.inserted).toBe(10);
    expect(await countEntries()).toBe(10);
  });
});

describe("seedEntries — safety: explicit --replace performs an atomic replace", () => {
  it("replaces pre-existing rows with exactly the 10 dev records", async () => {
    // Pre-populate with marker rows that must all disappear.
    await seedEntries([markerRecord("old-1"), markerRecord("old-2")], {
      db,
      replace: true,
    });
    const oldIds = await allEntryIds();
    expect(oldIds.length).toBe(2);

    const result = await seedEntries(loadDevSeed(), { db, replace: true });

    expect(result.mode).toBe("replace");
    expect(result.deleted).toBe(2);
    expect(result.inserted).toBe(10);

    const newIds = await allEntryIds();
    expect(newIds.length).toBe(10);
    // The old rows are gone: none of the pre-existing ids survive.
    const survivors = newIds.filter((id) => oldIds.includes(id));
    expect(survivors).toEqual([]);

    // Belt-and-suspenders: the marker source_urls are no longer present.
    const markerUrls = [
      "https://example.org/seed-test/old-1/source",
      "https://example.org/seed-test/old-2/source",
    ];
    const stillThere = await db
      .select({ id: entries.id })
      .from(entries)
      .where(inArray(entries.sourceUrl, markerUrls));
    expect(stillThere).toEqual([]);
  });

  it("is atomic on invalid input: an invalid record under --replace deletes nothing", async () => {
    // Pre-populate; these rows must remain because validation fails first.
    await seedEntries([markerRecord("intact-1"), markerRecord("intact-2")], {
      db,
      replace: true,
    });
    const before = await allEntryIds();
    expect(before.length).toBe(2);

    const records = loadDevSeed();
    const corrupted = records.map((r, i) =>
      i === 5 ? { ...r, last_verified_at: "not-a-date" } : r,
    );

    await expect(
      seedEntries(corrupted, { db, replace: true }),
    ).rejects.toBeInstanceOf(SeedValidationError);

    // Delete never happened because validation aborted before the transaction.
    const after = await allEntryIds();
    expect(after).toEqual(before);
  });
});

describe("mapSeedRecordToEntry — field mapping", () => {
  it("parses last_verified_at into a Date and omits created/updated for DB defaults", () => {
    const mapped = mapSeedRecordToEntry(markerRecord("map-a"));
    expect(mapped.lastVerifiedAt).toBeInstanceOf(Date);
    expect("createdAt" in mapped).toBe(false);
    expect("updatedAt" in mapped).toBe(false);
  });

  it("normalizes absent optional fields to null", () => {
    const mapped = mapSeedRecordToEntry(markerRecord("map-b"));
    expect(mapped.neighborhood).toBeNull();
    expect(mapped.tags).toBeNull();
    expect(mapped.latitude).toBeNull();
    expect(mapped.longitude).toBeNull();
    expect(mapped.eligibilityNotes).toBeNull();
  });
});
