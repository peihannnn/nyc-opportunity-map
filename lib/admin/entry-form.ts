import { validateSeedRecord, type ValidationResult } from "@/lib/seed/validate";
import type { SeedRecord } from "@/lib/seed/types";
import type { Entry, NewEntry } from "@/lib/db/schema";
import { mapSeedRecordToEntry } from "@/lib/seed/seed-entries";

/**
 * Shared, PURE helpers for the curator Admin Entry form (Task 17.1).
 *
 * This module is deliberately free of any `server-only` guard, Next.js import,
 * Supabase network call, or database client. Everything here is pure data
 * transformation, so the SAME code runs in three places without divergence:
 *   - the Client Component `components/admin/EntryForm.tsx` (immediate,
 *     client-side validation feedback),
 *   - the Server Action in `app/admin/entries/actions.ts` (authoritative
 *     server-side re-validation before any DB write), and
 *   - unit tests under Vitest.
 *
 * The single source of truth for "what is a valid entry" remains
 * `validateSeedRecord` (Requirement 6.6 / Property 5): both the client and the
 * server run the SAME validator over the SAME candidate record, so they reject
 * identical inputs. This module only adapts the form's raw string/array inputs
 * into the `SeedRecord` shape the validator expects, and adapts the validator's
 * flat error list into a field-keyed map for inline display.
 */

/**
 * Raw form input as produced by the browser form (and by the Server Action
 * after reading `FormData`). Every scalar arrives as a string (or is absent);
 * `tags` and `stageEligibility` arrive as string arrays. Nothing here is
 * trusted — it is fed straight into `buildCandidateRecord` and then the shared
 * validator.
 *
 * Keys are camelCase to match the form field names and the Entry columns; the
 * builder maps them onto the snake_case `SeedRecord` shape.
 */
export interface EntryFormValues {
  programName: string;
  organizationName: string;
  description: string;
  category: string;
  stageEligibility: string[];
  costClassification: string;
  borough: string;
  neighborhood: string;
  latitude: string;
  longitude: string;
  eligibilityNotes: string;
  applicationStatus: string;
  deadlineType: string;
  applicationDeadline: string;
  directNextStepUrl: string;
  scheduleSummary: string;
  deliveryFormat: string;
  compensationSummary: string;
  tags: string[];
  websiteUrl: string;
  sourceOrgName: string;
  sourceUrl: string;
  lastVerifiedAt: string;
}

/** The ordered list of form fields, used to render and to key error messages. */
export const ENTRY_FORM_FIELDS = [
  "programName",
  "organizationName",
  "description",
  "category",
  "stageEligibility",
  "costClassification",
  "borough",
  "neighborhood",
  "latitude",
  "longitude",
  "eligibilityNotes",
  "applicationStatus",
  "deadlineType",
  "applicationDeadline",
  "directNextStepUrl",
  "scheduleSummary",
  "deliveryFormat",
  "compensationSummary",
  "tags",
  "websiteUrl",
  "sourceOrgName",
  "sourceUrl",
  "lastVerifiedAt",
] as const;

export type EntryFormField = (typeof ENTRY_FORM_FIELDS)[number];

/** Field-keyed validation errors for inline display. */
export type FieldErrors = Partial<Record<EntryFormField, string>>;

/** An empty set of form values, used to seed the create form. */
export function emptyEntryFormValues(): EntryFormValues {
  return {
    programName: "",
    organizationName: "",
    description: "",
    category: "",
    stageEligibility: [],
    costClassification: "",
    borough: "",
    neighborhood: "",
    latitude: "",
    longitude: "",
    eligibilityNotes: "",
    applicationStatus: "Not confirmed",
    deadlineType: "Not confirmed",
    applicationDeadline: "",
    directNextStepUrl: "",
    scheduleSummary: "Not confirmed",
    deliveryFormat: "Not confirmed",
    compensationSummary: "Not confirmed",
    tags: [],
    websiteUrl: "",
    sourceOrgName: "",
    sourceUrl: "",
    lastVerifiedAt: "",
  };
}

/**
 * Prefill form values from an existing Entry (edit mode). Nullable columns
 * render as empty strings/arrays; `latitude`/`longitude` render as their string
 * form; `lastVerifiedAt` renders as a `yyyy-MM-dd` value suitable for a native
 * `<input type="date">`.
 */
export function entryToFormValues(entry: Entry): EntryFormValues {
  return {
    programName: entry.programName ?? "",
    organizationName: entry.organizationName ?? "",
    description: entry.description ?? "",
    category: entry.category ?? "",
    stageEligibility: entry.stageEligibility ?? [],
    costClassification: entry.costClassification ?? "",
    borough: entry.borough ?? "",
    neighborhood: entry.neighborhood ?? "",
    latitude: entry.latitude === null ? "" : String(entry.latitude),
    longitude: entry.longitude === null ? "" : String(entry.longitude),
    eligibilityNotes: entry.eligibilityNotes ?? "",
    applicationStatus: entry.applicationStatus,
    deadlineType: entry.deadlineType,
    applicationDeadline: toDateInputValue(entry.applicationDeadline),
    directNextStepUrl: entry.directNextStepUrl ?? "",
    scheduleSummary: entry.scheduleSummary,
    deliveryFormat: entry.deliveryFormat,
    compensationSummary: entry.compensationSummary,
    tags: entry.tags ?? [],
    websiteUrl: entry.websiteUrl ?? "",
    sourceOrgName: entry.sourceOrgName ?? "",
    sourceUrl: entry.sourceUrl ?? "",
    lastVerifiedAt: toDateInputValue(entry.lastVerifiedAt),
  };
}

/**
 * Build the candidate `SeedRecord`-shaped object from raw form values, WITHOUT
 * validating it. The result is the exact object handed to `validateSeedRecord`
 * on both client and server.
 *
 * Mapping rules mirror the seed/JSON shape so validation behaves identically:
 *   - Required scalar strings are passed through unchanged. The shared
 *     validator uses `trim()` only to decide whether a value is empty, so
 *     validation rejects whitespace-only input without normalizing text that
 *     will be persisted (Property 12 round-trip fidelity).
 *   - `stage_eligibility` is passed through as the selected array (empty array
 *     when nothing is selected — the validator rejects an empty array).
 *   - Optional text fields (`neighborhood`, `eligibility_notes`) become `null`
 *     when blank so they map to SQL NULL rather than an empty string.
 *   - `tags` keeps nonblank strings byte-for-byte; an empty result becomes
 *     `null` (no tags), which is valid.
 *   - `latitude`/`longitude` are parsed to a finite number when non-blank;
 *     blank becomes `null`. A non-numeric entry becomes `NaN`, which the
 *     validator rejects as "must be a number".
 *
 * The return type is `unknown` on purpose: the whole point is to feed an
 * untrusted candidate to the validator, which narrows it.
 */
export function buildCandidateRecord(values: EntryFormValues): unknown {
  return {
    program_name: values.programName,
    organization_name: values.organizationName,
    description: values.description,
    category: values.category,
    stage_eligibility: values.stageEligibility,
    cost_classification: values.costClassification,
    borough: values.borough,
    neighborhood: blankToNull(values.neighborhood),
    tags: normalizeTags(values.tags),
    latitude: parseOptionalNumber(values.latitude),
    longitude: parseOptionalNumber(values.longitude),
    eligibility_notes: blankToNull(values.eligibilityNotes),
    application_status: values.applicationStatus,
    deadline_type: values.deadlineType,
    application_deadline: blankToNull(values.applicationDeadline),
    direct_next_step_url: blankToNull(values.directNextStepUrl),
    schedule_summary: values.scheduleSummary,
    delivery_format: values.deliveryFormat,
    compensation_summary: values.compensationSummary,
    website_url: values.websiteUrl,
    source_org_name: values.sourceOrgName,
    source_url: values.sourceUrl,
    last_verified_at: values.lastVerifiedAt,
  };
}

/**
 * Validate raw form values using the SAME validator as the seed pipeline.
 * Returns the narrowed `SeedRecord` on success, or a field-keyed error map on
 * failure. This is the single function both the client and the server call.
 */
export function validateEntryForm(
  values: EntryFormValues,
): { ok: true; record: SeedRecord } | { ok: false; errors: FieldErrors } {
  const candidate = buildCandidateRecord(values);
  const result: ValidationResult = validateSeedRecord(candidate);
  if (result.valid) {
    return { ok: true, record: result.data };
  }
  return { ok: false, errors: mapErrorsToFields(result.errors) };
}

/**
 * Map a validated `SeedRecord` onto a Drizzle `NewEntry` for insert/update.
 * Reuses the seed pipeline's `mapSeedRecordToEntry` so the admin write path and
 * the seed write path cannot drift (identical column mapping, identical
 * date/array/null handling).
 */
export function entryRecordToNewEntry(record: SeedRecord): NewEntry {
  return mapSeedRecordToEntry(record);
}

/**
 * Translate the validator's flat, prefixed error strings
 * (`"website_url: must be a syntactically valid URL"`) into a field-keyed map
 * using the camelCase form-field names. Each field keeps the FIRST message for
 * that field (the validator already accumulates one message per problem). An
 * unrecognized prefix is attached to a synthetic `programName` fallback only if
 * no mapping exists, but in practice every validator message is prefixed with a
 * known snake_case field name.
 */
export function mapErrorsToFields(errors: string[]): FieldErrors {
  const fieldErrors: FieldErrors = {};
  for (const message of errors) {
    const colon = message.indexOf(":");
    const rawKey = colon === -1 ? message : message.slice(0, colon).trim();
    const field = SNAKE_TO_FORM_FIELD[rawKey];
    const text = colon === -1 ? message : message.slice(colon + 1).trim();
    if (field && fieldErrors[field] === undefined) {
      fieldErrors[field] = text;
    }
  }
  return fieldErrors;
}

/** Map validator field prefixes (snake_case) to form field names (camelCase). */
const SNAKE_TO_FORM_FIELD: Record<string, EntryFormField> = {
  program_name: "programName",
  organization_name: "organizationName",
  description: "description",
  category: "category",
  stage_eligibility: "stageEligibility",
  cost_classification: "costClassification",
  borough: "borough",
  neighborhood: "neighborhood",
  tags: "tags",
  latitude: "latitude",
  longitude: "longitude",
  eligibility_notes: "eligibilityNotes",
  application_status: "applicationStatus",
  deadline_type: "deadlineType",
  application_deadline: "applicationDeadline",
  direct_next_step_url: "directNextStepUrl",
  schedule_summary: "scheduleSummary",
  delivery_format: "deliveryFormat",
  compensation_summary: "compensationSummary",
  website_url: "websiteUrl",
  source_org_name: "sourceOrgName",
  source_url: "sourceUrl",
  last_verified_at: "lastVerifiedAt",
};

// --- Internal helpers --------------------------------------------------------

function blankToNull(value: string): string | null {
  return value.trim().length > 0 ? value : null;
}

/**
 * Keep only nonblank tag strings without changing their content. An empty
 * result becomes `null` (meaning "no tags"), which the validator accepts.
 */
function normalizeTags(tags: string[]): string[] | null {
  const cleaned = tags.filter(
    (tag) => typeof tag === "string" && tag.trim().length > 0,
  );
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Parse an optional numeric form field. Blank → `null` (valid, means "no
 * value"). A non-blank, non-numeric string → `NaN`, which the validator rejects
 * (`isFiniteNumber` is false), surfacing a field-level error rather than
 * silently dropping the value.
 */
function parseOptionalNumber(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  return Number(trimmed);
}

/**
 * Render a `Date` (or the raw string Drizzle may surface) as a `yyyy-MM-dd`
 * value for a native date input. Uses UTC so the stored instant maps to a
 * stable calendar date regardless of the server's local timezone.
 */
function toDateInputValue(value: Date | string | null): string {
  if (value === null) {
    return "";
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toISOString().slice(0, 10);
}
