/**
 * Seed record types for the Opportunity Map.
 *
 * `SeedRecord` describes the shape of each entry in `data/seed.json` (and
 * `data/seed.dev.json`). Keys are snake_case to match the on-disk JSON shape,
 * which the seed script later maps onto the camelCase Drizzle columns in
 * `lib/db/schema.ts`. The constrained fields (category, stage, cost, borough)
 * use strict string-literal union types so invalid literals are rejected at
 * compile time as well as at runtime by the validator.
 */

/** Allowed Entry categories. */
export type Category =
  | "Learning Programs"
  | "Career-Readiness Programs"
  | "Mentorship and Networking"
  | "Community Organizations"
  | "Scholarships and Financial Aid";

/** Allowed life/career stages an Entry may serve. */
export type Stage =
  | "High School"
  | "College Student"
  | "Recent Graduate / Early Career";

/** Allowed cost classifications. */
export type Cost = "Free" | "Low-Cost" | "Paid";

/** Allowed borough / service-area values. */
export type Borough =
  | "Manhattan"
  | "Brooklyn"
  | "Queens"
  | "Bronx"
  | "Staten Island"
  | "Citywide";

/**
 * The complete list of allowed values for each constrained field. These are
 * declared `as const` and typed as `readonly` tuples of the matching union so
 * the validator can check membership at runtime while staying in sync with the
 * union types above.
 */
export const CATEGORIES: readonly Category[] = [
  "Learning Programs",
  "Career-Readiness Programs",
  "Mentorship and Networking",
  "Community Organizations",
  "Scholarships and Financial Aid",
] as const;

export const STAGES: readonly Stage[] = [
  "High School",
  "College Student",
  "Recent Graduate / Early Career",
] as const;

export const COSTS: readonly Cost[] = ["Free", "Low-Cost", "Paid"] as const;

export const BOROUGHS: readonly Borough[] = [
  "Manhattan",
  "Brooklyn",
  "Queens",
  "Bronx",
  "Staten Island",
  "Citywide",
] as const;

/**
 * A single entry as it appears in the seed JSON file.
 *
 * Required fields must always be present; optional fields (`neighborhood`,
 * `tags`, `latitude`, `longitude`, `eligibility_notes`) may be omitted. Because
 * JSON has no `undefined`, these optional fields may also be an explicit `null`
 * to mean "no value" — the Entry columns they map to are nullable.
 */
export interface SeedRecord {
  program_name: string;
  organization_name: string;
  description: string;
  category: Category;
  /** Non-empty array of Stage values. */
  stage_eligibility: Stage[];
  cost_classification: Cost;
  borough: Borough;
  neighborhood?: string | null;
  tags?: string[] | null;
  latitude?: number | null;
  longitude?: number | null;
  eligibility_notes?: string | null;
  /** Syntactically valid URL (WHATWG `URL` constructor). */
  website_url: string;
  source_org_name: string;
  /** Syntactically valid URL (WHATWG `URL` constructor). */
  source_url: string;
  /** ISO 8601 date (or date-time) string. */
  last_verified_at: string;
}
