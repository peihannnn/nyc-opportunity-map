"use server";

import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/supabase/server";
import {
  createEntryCore,
  updateEntryCore,
  type EntryActionResult,
} from "@/lib/admin/entry-actions-core";
import type { EntryFormValues } from "@/lib/admin/entry-form";

/**
 * Server Actions for the curator Admin Entry form (Task 17.1).
 *
 * These are the thin, `"use server"` production bindings. They:
 *   1. Parse the submitted `FormData` into the `EntryFormValues` shape.
 *   2. Delegate to the pure, injectable core in
 *      `lib/admin/entry-actions-core.ts`, injecting the PROTECTED application
 *      DB client (`@/lib/db`, which carries its own `server-only` guard) and
 *      the real Supabase session resolver (`getCurrentUser`).
 *
 * All authorization (curator re-check, defense in depth) and validation
 * (`validateSeedRecord` re-run server-side before any write) live in the core,
 * so this file has no business logic to drift. The return value is a plain
 * serializable object the Client Component renders as inline field errors or
 * acts on for the success redirect.
 *
 * NEVER deletes a row and NEVER touches auth users.
 */

/**
 * The form state the Client Component threads through `useActionState`.
 *
 * The initial `idle` state uses the same `ok` discriminant as `EntryActionResult`
 * (set to a third literal `"idle"`) so the Client Component can narrow the union
 * on `state.ok` without a separate `status` field.
 */
export type EntryFormState = { ok: "idle" } | EntryActionResult;

/**
 * Create a new Entry. Bound as the `action` of the create form. Accepts the
 * previous state (unused except to satisfy the `useActionState` signature) and
 * the submitted `FormData`.
 */
export async function createEntryAction(
  _prev: EntryFormState,
  formData: FormData,
): Promise<EntryActionResult> {
  const values = parseFormData(formData);
  return createEntryCore(values, {
    db,
    getUser: getCurrentUser,
  });
}

/**
 * Update an existing Entry by id. The id is bound ahead of time via
 * `.bind(null, id)` on the edit page, so the action signature still matches
 * `useActionState`.
 */
export async function updateEntryAction(
  id: string,
  _prev: EntryFormState,
  formData: FormData,
): Promise<EntryActionResult> {
  const values = parseFormData(formData);
  return updateEntryCore(id, values, {
    db,
    getUser: getCurrentUser,
  });
}

/**
 * Read the raw form submission into `EntryFormValues`. Scalars come back as
 * strings (missing → ""); `stageEligibility` and `tags` are multi-value fields
 * read via `getAll`. No trimming/normalization happens here — the shared
 * `buildCandidateRecord` owns all of that so the client and server normalize
 * identically.
 */
function parseFormData(formData: FormData): EntryFormValues {
  return {
    programName: str(formData.get("programName")),
    organizationName: str(formData.get("organizationName")),
    description: str(formData.get("description")),
    category: str(formData.get("category")),
    stageEligibility: strArray(formData.getAll("stageEligibility")),
    costClassification: str(formData.get("costClassification")),
    borough: str(formData.get("borough")),
    neighborhood: str(formData.get("neighborhood")),
    latitude: str(formData.get("latitude")),
    longitude: str(formData.get("longitude")),
    eligibilityNotes: str(formData.get("eligibilityNotes")),
    applicationStatus: str(formData.get("applicationStatus")),
    deadlineType: str(formData.get("deadlineType")),
    applicationDeadline: str(formData.get("applicationDeadline")),
    directNextStepUrl: str(formData.get("directNextStepUrl")),
    scheduleSummary: str(formData.get("scheduleSummary")),
    deliveryFormat: str(formData.get("deliveryFormat")),
    compensationSummary: str(formData.get("compensationSummary")),
    tags: strArray(formData.getAll("tags")),
    websiteUrl: str(formData.get("websiteUrl")),
    sourceOrgName: str(formData.get("sourceOrgName")),
    sourceUrl: str(formData.get("sourceUrl")),
    lastVerifiedAt: str(formData.get("lastVerifiedAt")),
  };
}

function str(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value : "";
}

function strArray(values: FormDataEntryValue[]): string[] {
  return values.filter((v): v is string => typeof v === "string");
}
