import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { validateSeedRecord } from "./validate";
import {
  APPLICATION_STATUSES,
  BOROUGHS,
  CATEGORIES,
  COSTS,
  DELIVERY_FORMATS,
  STAGES,
} from "./types";

/**
 * Property 5: Seed and form validation reject invalid records consistently.
 *
 * Feature: opportunity-map, Property 5: seed-and-form-validation-consistency
 *
 * Validates: Requirements 6.6, 6.7, 10.5
 *
 * The validator is PURE — it imports only `./validate` and `./types`, neither
 * of which performs any I/O, DB access, or network call. The module graph
 * therefore contains no DB write path reachable from an (in)valid record; this
 * test asserts the acceptance/rejection contract across a wide input space.
 */

const NUM_RUNS = 100;

/** Arbitrary that produces a syntactically valid http(s) URL. */
const validUrl = fc
  .tuple(
    fc.constantFrom("http", "https"),
    fc.domain(),
    fc.array(fc.webSegment(), { maxLength: 3 }),
  )
  .map(
    ([scheme, domain, segments]) =>
      `${scheme}://${domain}${segments.length ? "/" + segments.join("/") : ""}`,
  );

/** Arbitrary that produces an ISO 8601 date string. */
const isoDate = fc
  .date({
    min: new Date("2000-01-01T00:00:00Z"),
    max: new Date("2030-12-31T00:00:00Z"),
    noInvalidDate: true,
  })
  .map((d) => d.toISOString());

/** A non-empty, non-blank string (survives the validator's trim() check). */
const nonBlankString = fc
  .string({ minLength: 1 })
  .filter((s) => s.trim().length > 0);

/**
 * Arbitrary that produces a fully valid SeedRecord. All required keys are
 * always present; the optional fields are modelled explicitly via `fc.option`
 * with `nil: undefined` (the test strips the undefined keys before validating).
 */
const validRecord = fc.record({
  program_name: nonBlankString,
  organization_name: nonBlankString,
  description: nonBlankString,
  category: fc.constantFrom(...CATEGORIES),
  stage_eligibility: fc.uniqueArray(fc.constantFrom(...STAGES), {
    minLength: 1,
    maxLength: STAGES.length,
  }),
  cost_classification: fc.constantFrom(...COSTS),
  borough: fc.constantFrom(...BOROUGHS),
  application_status: fc.constantFrom(...APPLICATION_STATUSES),
  deadline_type: fc.constant("Rolling" as const),
  schedule_summary: nonBlankString,
  delivery_format: fc.constantFrom(...DELIVERY_FORMATS),
  compensation_summary: nonBlankString,
  source_org_name: nonBlankString,
  website_url: validUrl,
  source_url: validUrl,
  last_verified_at: isoDate,
  // Optional fields — sometimes present (undefined is stripped before validate).
  neighborhood: fc.option(fc.string(), { nil: undefined }),
  tags: fc.option(fc.array(fc.string(), { maxLength: 5 }), {
    nil: undefined,
  }),
  latitude: fc.option(fc.double({ noNaN: true, noDefaultInfinity: true }), {
    nil: undefined,
  }),
  longitude: fc.option(fc.double({ noNaN: true, noDefaultInfinity: true }), {
    nil: undefined,
  }),
  direct_next_step_url: fc.option(validUrl, { nil: undefined }),
});

const REQUIRED_STRING_FIELDS = [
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

describe("Property 5: seed-and-form-validation-consistency", () => {
  it("accepts randomly generated valid records", () => {
    fc.assert(
      fc.property(validRecord, (record) => {
        // Drop undefined optional keys so the record resembles parsed JSON.
        const cleaned = Object.fromEntries(
          Object.entries(record).filter(([, v]) => v !== undefined),
        );
        const result = validateSeedRecord(cleaned);
        expect(result.valid).toBe(true);
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("rejects records with missing required fields and/or invalid URLs", () => {
    fc.assert(
      fc.property(
        validRecord,
        // Which required fields to delete (at least one, usually).
        fc.uniqueArray(fc.constantFrom(...REQUIRED_STRING_FIELDS), {
          maxLength: REQUIRED_STRING_FIELDS.length,
        }),
        // Whether to also corrupt the URLs.
        fc.boolean(),
        fc.boolean(),
        (record, fieldsToDrop, breakWebsite, breakSource) => {
          // Ensure the record is actually invalid: if nothing would be dropped
          // and no URL corrupted, force at least one broken required field.
          let fields = [...fieldsToDrop];
          if (fields.length === 0 && !breakWebsite && !breakSource) {
            fields = ["program_name"];
          }

          const mutated: Record<string, unknown> = Object.fromEntries(
            Object.entries(record).filter(([, v]) => v !== undefined),
          );

          for (const f of fields) {
            delete mutated[f];
          }
          if (breakWebsite) {
            mutated.website_url = "not a valid url";
          }
          if (breakSource) {
            mutated.source_url = "http://";
          }

          const result = validateSeedRecord(mutated);
          expect(result.valid).toBe(false);
          if (!result.valid) {
            expect(result.errors.length).toBeGreaterThan(0);
          }
        },
      ),
      { numRuns: NUM_RUNS },
    );
  });

  it("rejects arbitrary non-object inputs", () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.integer(),
          fc.string(),
          fc.boolean(),
          fc.constant(null),
          fc.array(fc.anything()),
        ),
        (input) => {
          const result = validateSeedRecord(input);
          expect(result.valid).toBe(false);
          if (!result.valid) {
            expect(result.errors.length).toBeGreaterThan(0);
          }
        },
      ),
      { numRuns: NUM_RUNS },
    );
  });
});
