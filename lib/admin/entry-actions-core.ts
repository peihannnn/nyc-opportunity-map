import { eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

import { entries } from "@/lib/db/schema";
import {
  isCurator as defaultIsCurator,
  type AuthorizableUser,
} from "@/lib/auth/authorize";
import {
  entryRecordToNewEntry,
  validateEntryForm,
  type EntryFormValues,
  type FieldErrors,
} from "./entry-form";

/**
 * Pure, injectable CORE of the Admin Entry create/update Server Actions
 * (Task 17.1). It mirrors the `lib/entries/queries.ts` design: this module
 * NEVER imports a database client or a Supabase session helper. Every external
 * dependency — the Drizzle handle, the current-user resolver, and the curator
 * decision — is passed in. The thin `"use server"` wrapper in
 * `app/admin/entries/actions.ts` binds the real application client and the real
 * Supabase session; tests inject a guard-free client plus a stubbed curator
 * decision, so no real auth session is ever required.
 *
 * Both operations enforce the same two gates IN ORDER before any write:
 *   1. Authorization (defense in depth): re-check the curator claim
 *      server-side even though the middleware already protects `/admin`. A
 *      non-curator (or missing user) is rejected with `{ ok: false,
 *      reason: "unauthorized" }` and NO write occurs.
 *   2. Validation: re-run the SAME validator used client-side
 *      (`validateEntryForm` → `validateSeedRecord`). On failure, return
 *      structured field errors and perform NO write (Property 5, Requirement
 *      6.6/6.7).
 *
 * Only after both gates pass does the core INSERT (create) or UPDATE by id
 * (edit). The entry is never deleted and auth users are never touched.
 */

// The core only issues select/insert/update against `entries`, so it accepts
// any PostgresJsDatabase regardless of its schema generic — matching BOTH the
// protected app client (`lib/db`) and the guard-free test client
// (`lib/db/client`). Imported as a type only, so no runtime db dependency.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type EntriesWriteDb = PostgresJsDatabase<any>;

/** Structured result returned by the create/update core. */
export type EntryActionResult =
  | { ok: true; id: string }
  | { ok: false; reason: "unauthorized" }
  | { ok: false; reason: "validation"; errors: FieldErrors }
  | { ok: false; reason: "not_found" };

/** Dependencies injected into the core so it needs no ambient singletons. */
export interface EntryActionDeps {
  db: EntriesWriteDb;
  /** Resolve the current authenticated user (or null). */
  getUser: () => Promise<AuthorizableUser | null>;
  /**
   * Curator decision. Defaults to the shared `isCurator` (TRUSTED
   * `app_metadata.role` only). Overridable in tests.
   */
  isCurator?: (user: AuthorizableUser | null | undefined) => boolean;
}

/**
 * Create a new Entry from submitted form values.
 *
 * Order: authorize → validate → insert. Returns the new row id on success.
 */
export async function createEntryCore(
  values: EntryFormValues,
  deps: EntryActionDeps,
): Promise<EntryActionResult> {
  const authorized = await authorize(deps);
  if (!authorized) {
    return { ok: false, reason: "unauthorized" };
  }

  const validated = validateEntryForm(values);
  if (!validated.ok) {
    return { ok: false, reason: "validation", errors: validated.errors };
  }

  const newEntry = entryRecordToNewEntry(validated.record);
  const inserted = await deps.db
    .insert(entries)
    .values(newEntry)
    .returning({ id: entries.id });

  const id = inserted[0]?.id;
  if (id === undefined) {
    // An insert that returns no id should never happen, but never fabricate a
    // success without a real id.
    throw new Error("Entry insert returned no id.");
  }
  return { ok: true, id };
}

/**
 * Update an existing Entry by id from submitted form values.
 *
 * Order: authorize → validate → update. The submitted `last_verified_at` is
 * persisted (Requirement 6.3: record the new verification date on save) and
 * `updated_at` is bumped to now on every write. Returns `not_found` if no row
 * with that id exists (after authorization and validation both pass, so a
 * non-curator still cannot probe for existence).
 */
export async function updateEntryCore(
  id: string,
  values: EntryFormValues,
  deps: EntryActionDeps,
): Promise<EntryActionResult> {
  const authorized = await authorize(deps);
  if (!authorized) {
    return { ok: false, reason: "unauthorized" };
  }

  const validated = validateEntryForm(values);
  if (!validated.ok) {
    return { ok: false, reason: "validation", errors: validated.errors };
  }

  const newEntry = entryRecordToNewEntry(validated.record);
  const updated = await deps.db
    .update(entries)
    .set({
      programName: newEntry.programName,
      organizationName: newEntry.organizationName,
      description: newEntry.description,
      category: newEntry.category,
      stageEligibility: newEntry.stageEligibility,
      costClassification: newEntry.costClassification,
      borough: newEntry.borough,
      neighborhood: newEntry.neighborhood ?? null,
      tags: newEntry.tags ?? null,
      latitude: newEntry.latitude ?? null,
      longitude: newEntry.longitude ?? null,
      eligibilityNotes: newEntry.eligibilityNotes ?? null,
      applicationStatus: newEntry.applicationStatus,
      deadlineType: newEntry.deadlineType,
      applicationDeadline: newEntry.applicationDeadline ?? null,
      directNextStepUrl: newEntry.directNextStepUrl ?? null,
      scheduleSummary: newEntry.scheduleSummary,
      deliveryFormat: newEntry.deliveryFormat,
      compensationSummary: newEntry.compensationSummary,
      websiteUrl: newEntry.websiteUrl,
      sourceOrgName: newEntry.sourceOrgName,
      sourceUrl: newEntry.sourceUrl,
      lastVerifiedAt: newEntry.lastVerifiedAt,
      // Bump the modification timestamp on every edit.
      updatedAt: new Date(),
    })
    .where(eq(entries.id, id))
    .returning({ id: entries.id });

  const updatedId = updated[0]?.id;
  if (updatedId === undefined) {
    return { ok: false, reason: "not_found" };
  }
  return { ok: true, id: updatedId };
}

/** Resolve the current user and apply the curator decision. */
async function authorize(deps: EntryActionDeps): Promise<boolean> {
  const check = deps.isCurator ?? defaultIsCurator;
  const user = await deps.getUser();
  return check(user);
}
