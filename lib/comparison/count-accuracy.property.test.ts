import { describe, expect, it } from "vitest";
import fc from "fast-check";

import { entryMatches } from "@/lib/entries/queries";
import type { Entry } from "@/lib/db/schema";
import { BOROUGHS, CATEGORIES } from "@/lib/seed/types";
import { FIVE_BOROUGHS } from "@/lib/map/geo";
import { buildBoroughCategoryMatrix } from "./aggregate";

/**
 * Feature: opportunity-map, Property 9: count-accuracy-map
 *
 * Property 9: Count accuracy across Map and Comparison Views.
 *
 * For any dataset with mixed hidden/retired flags and varied borough/category
 * combinations, the Comparison View's borough (and borough×category) counts
 * equal the EXACT count of non-hidden, non-retired entries for that area —
 * computed independently here. A hidden or retired entry never contributes to
 * any count.
 *
 * The pipeline under test mirrors the page: the public query layer selects
 * visible entries (modeled by `entryMatches({})`, the authoritative predicate
 * the SQL mirrors), then `buildBoroughCategoryMatrix` aggregates them.
 */

const NUM_RUNS = 100;

function makeEntry(parts: {
  idSeed: number;
  category: string;
  borough: string;
  hidden: boolean;
  retired: boolean;
}): Entry {
  return {
    id: `gen-${parts.idSeed}`,
    programName: "Gen Program",
    organizationName: "Gen Org",
    description: "desc",
    category: parts.category,
    stageEligibility: ["High School"],
    costClassification: "Free",
    borough: parts.borough,
    neighborhood: null,
    tags: null,
    latitude: null,
    longitude: null,
    eligibilityNotes: null,
    applicationStatus: "Not confirmed",
    deadlineType: "Not confirmed",
    applicationDeadline: null,
    directNextStepUrl: null,
    scheduleSummary: "Not confirmed",
    deliveryFormat: "Not confirmed",
    compensationSummary: "Not confirmed",
    websiteUrl: "https://example.org/gen",
    sourceOrgName: "Gen Org",
    sourceUrl: "https://example.org/gen/source",
    lastVerifiedAt: new Date("2026-01-15T00:00:00Z"),
    hidden: parts.hidden,
    retired: parts.retired,
    healthCheckStatus: null,
    healthCheckCode: null,
    healthLastOkAt: null,
    createdAt: new Date("2026-01-15T00:00:00Z"),
    updatedAt: new Date("2026-01-15T00:00:00Z"),
  };
}

const entryPartsArb = fc.record({
  // Include Citywide in the generator so out-of-five-boroughs handling is
  // exercised too.
  borough: fc.constantFrom(...BOROUGHS),
  category: fc.constantFrom(...CATEGORIES),
  hidden: fc.boolean(),
  retired: fc.boolean(),
});

describe("Property 9: comparison counts are accurate and exclude hidden/retired", () => {
  it("each cell equals the independent count of visible entries for that borough×category", () => {
    fc.assert(
      fc.property(
        fc.array(entryPartsArb, { minLength: 0, maxLength: 60 }),
        (partsList) => {
          const dataset = partsList.map((p, i) =>
            makeEntry({ ...p, idSeed: i }),
          );

          // Visible set = exactly what the public query layer would return.
          const visible = dataset.filter((e) => entryMatches(e, {}));
          const matrix = buildBoroughCategoryMatrix(visible);

          // Independent expected counts over the FIVE boroughs × categories,
          // counting only non-hidden, non-retired rows.
          for (const borough of FIVE_BOROUGHS) {
            for (const category of CATEGORIES) {
              const expected = dataset.filter(
                (e) =>
                  !e.hidden &&
                  !e.retired &&
                  e.borough === borough &&
                  e.category === category,
              ).length;
              expect(matrix.counts[borough][category]).toBe(expected);
            }
          }

          // Grand total equals all visible entries assigned to a borough row
          // (i.e. visible entries whose borough is one of the five).
          const expectedTotal = dataset.filter(
            (e) =>
              !e.hidden &&
              !e.retired &&
              (FIVE_BOROUGHS as readonly string[]).includes(e.borough),
          ).length;
          expect(matrix.total).toBe(expectedTotal);

          // No hidden/retired entry can have contributed: the sum of all cells
          // equals the grand total, which counts only visible rows.
          let sum = 0;
          for (const b of matrix.boroughs) {
            for (const c of matrix.categories) {
              sum += matrix.counts[b][c];
            }
          }
          expect(sum).toBe(matrix.total);
        },
      ),
      { numRuns: NUM_RUNS },
    );
  });
});
