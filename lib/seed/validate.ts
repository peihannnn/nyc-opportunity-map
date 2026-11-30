import {
  BOROUGHS,
  CATEGORIES,
  COSTS,
  APPLICATION_STATUSES,
  DEADLINE_TYPES,
  DELIVERY_FORMATS,
  STAGES,
  type ApplicationStatus,
  type Borough,
  type Category,
  type Cost,
  type DeadlineType,
  type DeliveryFormat,
  type SeedRecord,
  type Stage,
} from "./types";

/**
 * Result of validating a single candidate seed record.
 *
 * On success, `data` is the input narrowed to a `SeedRecord`. On failure,
 * `errors` contains one human-readable, field-level message per problem found
 * (all errors are accumulated, not just the first).
 */
export type ValidationResult =
  { valid: true; data: SeedRecord } | { valid: false; errors: string[] };

/**
 * Validate a candidate seed record.
 *
 * This function is PURE: it performs no I/O, no database access, and no network
 * calls. In particular, URL validation checks only *syntactic* validity via the
 * WHATWG `URL` constructor — it never fetches the URL or performs a
 * reachability check. Because the function has no side-effect path, no database
 * write can be reached from an invalid (or any) record through this validator.
 *
 * All field-level problems are accumulated and returned together.
 */
export function validateSeedRecord(record: unknown): ValidationResult {
  // The input must be a non-null, non-array object.
  if (typeof record !== "object" || record === null || Array.isArray(record)) {
    return {
      valid: false,
      errors: ["record: must be a non-null object"],
    };
  }

  const r = record as Record<string, unknown>;
  const errors: string[] = [];

  // --- Required, non-empty string fields -------------------------------------
  const requiredStringFields = [
    "program_name",
    "organization_name",
    "description",
    "category",
    "cost_classification",
    "borough",
    "application_status",
    "deadline_type",
    "schedule_summary",
    "delivery_format",
    "compensation_summary",
    "source_org_name",
    "website_url",
    "source_url",
    "last_verified_at",
  ] as const;

  for (const field of requiredStringFields) {
    if (!isNonEmptyString(r[field])) {
      errors.push(`${field}: is required and must be a non-empty string`);
    }
  }

  // --- Constrained enum fields ----------------------------------------------
  // Only check membership when the value is a non-empty string; a missing /
  // empty value already produced a "required" error above, so we avoid a
  // duplicate, less-helpful message.
  if (isNonEmptyString(r.category) && !isOneOf(r.category, CATEGORIES)) {
    errors.push(`category: must be one of ${formatAllowed(CATEGORIES)}`);
  }

  if (
    isNonEmptyString(r.cost_classification) &&
    !isOneOf(r.cost_classification, COSTS)
  ) {
    errors.push(`cost_classification: must be one of ${formatAllowed(COSTS)}`);
  }

  if (isNonEmptyString(r.borough) && !isOneOf(r.borough, BOROUGHS)) {
    errors.push(`borough: must be one of ${formatAllowed(BOROUGHS)}`);
  }

  if (
    isNonEmptyString(r.application_status) &&
    !isOneOf(r.application_status, APPLICATION_STATUSES)
  ) {
    errors.push(
      `application_status: must be one of ${formatAllowed(APPLICATION_STATUSES)}`,
    );
  }

  if (
    isNonEmptyString(r.deadline_type) &&
    !isOneOf(r.deadline_type, DEADLINE_TYPES)
  ) {
    errors.push(
      `deadline_type: must be one of ${formatAllowed(DEADLINE_TYPES)}`,
    );
  }

  if (
    isNonEmptyString(r.delivery_format) &&
    !isOneOf(r.delivery_format, DELIVERY_FORMATS)
  ) {
    errors.push(
      `delivery_format: must be one of ${formatAllowed(DELIVERY_FORMATS)}`,
    );
  }

  // --- stage_eligibility: required non-empty Stage[] ------------------------
  const stageValue = r.stage_eligibility;
  if (!Array.isArray(stageValue)) {
    errors.push("stage_eligibility: is required and must be an array");
  } else if (stageValue.length === 0) {
    errors.push("stage_eligibility: must be a non-empty array");
  } else {
    const invalid = stageValue.filter((s) => !isOneOf(s, STAGES));
    if (invalid.length > 0) {
      errors.push(
        `stage_eligibility: every element must be one of ${formatAllowed(
          STAGES,
        )}`,
      );
    }
  }

  // --- URL syntax (WHATWG URL constructor; no reachability check) -----------
  if (isNonEmptyString(r.website_url) && !isValidUrl(r.website_url)) {
    errors.push("website_url: must be a syntactically valid URL");
  }
  if (isNonEmptyString(r.source_url) && !isValidUrl(r.source_url)) {
    errors.push("source_url: must be a syntactically valid URL");
  }
  if (
    !isAbsent(r.direct_next_step_url) &&
    (!isNonEmptyString(r.direct_next_step_url) ||
      !isValidHttpUrl(r.direct_next_step_url))
  ) {
    errors.push(
      "direct_next_step_url: if present, must be a valid http or https URL",
    );
  }

  // --- last_verified_at: ISO 8601 date/date-time ----------------------------
  if (
    isNonEmptyString(r.last_verified_at) &&
    !isIsoDateString(r.last_verified_at)
  ) {
    errors.push("last_verified_at: must be a valid ISO 8601 date string");
  }

  const fixedDeadline = r.deadline_type === "Fixed date";
  if (fixedDeadline) {
    if (
      !isNonEmptyString(r.application_deadline) ||
      !isIsoDateString(r.application_deadline)
    ) {
      errors.push(
        "application_deadline: is required as an ISO 8601 date when deadline type is Fixed date",
      );
    }
  } else if (!isAbsent(r.application_deadline)) {
    errors.push(
      "application_deadline: must be empty unless deadline type is Fixed date",
    );
  }

  // --- Optional fields -------------------------------------------------------
  // JSON has no `undefined`, and the Entry columns these map to are nullable,
  // so an explicit `null` is treated the same as an absent value: "no value",
  // which is always valid. Only a present, non-null value is type-checked.
  if (!isAbsent(r.tags)) {
    if (!Array.isArray(r.tags)) {
      errors.push("tags: if present, must be an array of strings");
    } else if (!r.tags.every((t) => typeof t === "string")) {
      errors.push("tags: every element must be a string");
    }
  }

  if (!isAbsent(r.neighborhood) && typeof r.neighborhood !== "string") {
    errors.push("neighborhood: if present, must be a string");
  }

  if (
    !isAbsent(r.eligibility_notes) &&
    typeof r.eligibility_notes !== "string"
  ) {
    errors.push("eligibility_notes: if present, must be a string");
  }

  if (!isAbsent(r.latitude) && !isFiniteNumber(r.latitude)) {
    errors.push("latitude: if present, must be a number");
  }

  if (!isAbsent(r.longitude) && !isFiniteNumber(r.longitude)) {
    errors.push("longitude: if present, must be a number");
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // All checks passed; the input conforms to SeedRecord.
  return { valid: true, data: r as unknown as SeedRecord };
}

// --- Internal helpers --------------------------------------------------------

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * True when an optional field carries "no value". JSON cannot express
 * `undefined`, so an explicit `null` is treated identically to an absent key.
 */
function isAbsent(value: unknown): value is null | undefined {
  return value === undefined || value === null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isOneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
): value is T {
  return (
    typeof value === "string" && (allowed as readonly string[]).includes(value)
  );
}

function formatAllowed(allowed: readonly string[]): string {
  return allowed.map((v) => `"${v}"`).join(", ");
}

/**
 * Syntactic URL validity only. Uses the WHATWG `URL` constructor, which throws
 * on malformed input. No network request is made.
 */
function isValidUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Strict-ish ISO 8601 check: the string must match an ISO date or date-time
 * shape AND be parseable by `Date.parse`. This rejects free-form strings such
 * as "not-a-date" or "2024/13/40" while accepting "2024-01-15" and
 * "2024-01-15T12:30:00Z".
 */
function isIsoDateString(value: string): boolean {
  const isoShape =
    /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;
  if (!isoShape.test(value)) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

// Re-export the constrained literal types so consumers can import them from a
// single module alongside the validator.
export type {
  ApplicationStatus,
  Borough,
  Category,
  Cost,
  DeadlineType,
  DeliveryFormat,
  SeedRecord,
  Stage,
};
