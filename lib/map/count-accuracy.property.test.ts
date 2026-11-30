import { describe, expect, it } from "vitest";
import fc from "fast-check";

import { entryMatches } from "@/lib/entries/queries";
import { toMapEntry } from "@/lib/entries/map-entry";
import type { Entry } from "@/lib/db/schema";
import { BOROUGHS, CATEGORIES } from "@/lib/seed/types";
import { FIVE_BOROUGHS, countByBorough, filterEntriesByBorough } from "./geo";

/**
 * Feature: opportunity-map, Property 9: count-accuracy-map
 *
 * Property 9: Count accuracy across Map and Comparison Views (Map side).
 *
 * For any dataset with mixed hidden/retired flags and varied boroughs, the Map
 * View's per-borough counts equal the EXACT count of non-hidden, non-retired
 * entries for that borough, and selecting a borough yields exactly that
 * borough's visible entries. A hidden or retired entry never appears in or
 * affects any map count.
 *
 * The pipeline under test mirrors the Map View: the public query layer selects
 * visible entries (modeled by `entryMatches({})`, which the SQL mirrors), the
 * API projects each to a `MapEntry`, and the client counts/filters by borough.
 */

const NUM_RUNS = 100;

function makeEntry(parts: {
  idSeed: number;
  borough: string;
  category: string;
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
  borough: fc.constantFrom(...BOROUGHS), // includes Citywide
  category: fc.constantFrom(...CATEGORIES),
  hidden: fc.boolean(),
  retired: fc.boolean(),
});

describe("Property 9: map borough counts are accurate and exclude hidden/retired", () => {
  it("per-borough counts equal the independent visible count; selection matches", () => {
    fc.assert(
      fc.property(
        fc.array(entryPartsArb, { minLength: 0, maxLength: 60 }),
        (partsList) => {
          const dataset = partsList.map((p, i) =>
            makeEntry({ ...p, idSeed: i }),
          );

          // The Map View pipeline: public query layer -> MapEntry projection.
          const visible = dataset.filter((e) => entryMatches(e, {}));
          const mapEntries = visible.map(toMapEntry);

          const counts = countByBorough(mapEntries);

          for (const borough of FIVE_BOROUGHS) {
            const expected = dataset.filter(
              (e) => !e.hidden && !e.retired && e.borough === borough,
            ).length;
            expect(counts[borough]).toBe(expected);

            // Selecting the borough yields exactly those visible entries.
            const selected = filterEntriesByBorough(mapEntries, borough);
            expect(selected).toHaveLength(expected);
            expect(selected.every((e) => e.borough === borough)).toBe(true);
            // And none of them is a hidden/retired entry (by id cross-check).
            const hiddenOrRetiredIds = new Set(
              dataset.filter((e) => e.hidden || e.retired).map((e) => e.id),
            );
            expect(selected.some((e) => hiddenOrRetiredIds.has(e.id))).toBe(
              false,
            );
          }

          // No hidden/retired entry appears anywhere in the map set.
          const visibleIds = new Set(mapEntries.map((e) => e.id));
          for (const e of dataset) {
            if (e.hidden || e.retired) {
              expect(visibleIds.has(e.id)).toBe(false);
            }
          }
        },
      ),
      { numRuns: NUM_RUNS },
    );
  });
});
