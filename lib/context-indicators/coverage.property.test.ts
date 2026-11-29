import { describe, expect, it } from "vitest";
import fc from "fast-check";

import { FIVE_BOROUGHS } from "@/lib/map/geo";
import type { ContextIndicator } from "@/lib/db/schema";
import { selectCompleteIndicators } from "./coverage";

/**
 * Feature: opportunity-map, Property 6: context-indicator-coverage
 *
 * Property 6: Context Indicator display requires complete borough coverage.
 *
 * For any set of context-indicator rows where each `indicator_id` covers 1–5
 * boroughs, `selectCompleteIndicators` returns ONLY the indicators that have a
 * row for all five boroughs, and any indicator with fewer than five borough
 * rows is entirely absent from the output.
 */

const NUM_RUNS = 100;

/** Build a context-indicator row (only the fields the helper reads matter). */
function row(
  indicatorId: string,
  borough: string,
  value: number,
): ContextIndicator {
  return {
    id: `${indicatorId}-${borough}`,
    label: `${indicatorId} label`,
    borough,
    indicatorId,
    value,
    sourceOrg: "Source Org",
    sourceUrl: "https://example.org/source",
    publishedAt: "2026-01-01",
  };
}

// An indicator spec: an id plus a non-empty subset of the five boroughs.
const indicatorArb = fc.record({
  id: fc
    .string({ minLength: 1, maxLength: 6 })
    .filter((s) => s.trim().length > 0),
  boroughs: fc.uniqueArray(fc.constantFrom(...FIVE_BOROUGHS), {
    minLength: 1,
    maxLength: 5,
  }),
});

describe("Property 6: context indicators require all five boroughs", () => {
  it("returns exactly the indicators with full five-borough coverage", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(indicatorArb, {
          minLength: 0,
          maxLength: 8,
          selector: (i) => i.id,
        }),
        (specs) => {
          const rows: ContextIndicator[] = [];
          for (const spec of specs) {
            for (const borough of spec.boroughs) {
              rows.push(row(spec.id, borough, Math.random()));
            }
          }

          const result = selectCompleteIndicators(rows);
          const returnedIds = new Set(result.map((r) => r.indicatorId));

          const expectedComplete = specs
            .filter((s) => s.boroughs.length === 5)
            .map((s) => s.id);
          const expectedIncomplete = specs
            .filter((s) => s.boroughs.length < 5)
            .map((s) => s.id);

          // Every fully-covered indicator appears...
          for (const id of expectedComplete) {
            expect(returnedIds.has(id)).toBe(true);
          }
          // ...and no partially-covered indicator appears.
          for (const id of expectedIncomplete) {
            expect(returnedIds.has(id)).toBe(false);
          }

          // Each returned indicator carries a value for all five boroughs.
          for (const indicator of result) {
            for (const borough of FIVE_BOROUGHS) {
              expect(indicator.valuesByBorough[borough]).not.toBeUndefined();
            }
          }
        },
      ),
      { numRuns: NUM_RUNS },
    );
  });

  it("drops an indicator that is one borough short, even with extra non-borough rows", () => {
    const rows = [
      row("youth_pop", "Manhattan", 1),
      row("youth_pop", "Brooklyn", 2),
      row("youth_pop", "Queens", 3),
      row("youth_pop", "Bronx", 4),
      // Missing Staten Island; a Citywide row must NOT satisfy coverage.
      row("youth_pop", "Citywide", 99),
    ];
    expect(selectCompleteIndicators(rows)).toEqual([]);
  });
});
