import type { ContextIndicator } from "@/lib/db/schema";
import { FIVE_BOROUGHS } from "@/lib/map/geo";

/**
 * Pure coverage logic for Context Indicators (Requirement 3.4).
 *
 * A Context Indicator may be shown on the Comparison View ONLY when it has a
 * value for ALL FIVE boroughs. Showing an indicator that covers only some
 * boroughs would invite a misleading partial comparison, so any `indicator_id`
 * missing even one borough is dropped entirely.
 *
 * This logic is kept pure (no DB) so it can be unit/property-tested directly;
 * the DB query in `./queries` fetches rows and defers the decision to here.
 */

/** A fully-covered indicator: one row per borough, grouped under its id. */
export interface CompleteIndicator {
  indicatorId: string;
  label: string;
  sourceOrg: string;
  sourceUrl: string;
  publishedAt: string;
  /** One value per borough (all five boroughs present). */
  valuesByBorough: Record<string, number>;
}

/**
 * Group raw `context_indicators` rows by `indicator_id` and keep ONLY the
 * indicators that have a row for every one of the five boroughs.
 *
 * - Duplicate (indicator, borough) rows: the last one seen wins for the value;
 *   coverage is still judged on the set of DISTINCT boroughs present.
 * - Rows whose borough is outside the five boroughs (e.g. `Citywide`) do not
 *   count toward the five-borough coverage requirement.
 * - Label/source/date are taken from the indicator's rows (first non-empty);
 *   these are expected to be consistent across an indicator's borough rows.
 * - Output is sorted by `indicatorId` for a stable, deterministic order.
 */
export function selectCompleteIndicators(
  rows: ContextIndicator[],
): CompleteIndicator[] {
  const required = new Set<string>(FIVE_BOROUGHS);

  interface Accumulator {
    indicatorId: string;
    label: string;
    sourceOrg: string;
    sourceUrl: string;
    publishedAt: string;
    valuesByBorough: Record<string, number>;
  }

  const byId = new Map<string, Accumulator>();

  for (const row of rows) {
    let acc = byId.get(row.indicatorId);
    if (acc === undefined) {
      acc = {
        indicatorId: row.indicatorId,
        label: row.label,
        sourceOrg: row.sourceOrg,
        sourceUrl: row.sourceUrl,
        publishedAt: row.publishedAt,
        valuesByBorough: {},
      };
      byId.set(row.indicatorId, acc);
    }
    // Only the five boroughs count toward coverage and display.
    if (required.has(row.borough)) {
      acc.valuesByBorough[row.borough] = row.value;
    }
  }

  const complete: CompleteIndicator[] = [];
  for (const acc of byId.values()) {
    const covered = FIVE_BOROUGHS.every(
      (borough) => acc.valuesByBorough[borough] !== undefined,
    );
    if (covered) {
      complete.push({
        indicatorId: acc.indicatorId,
        label: acc.label,
        sourceOrg: acc.sourceOrg,
        sourceUrl: acc.sourceUrl,
        publishedAt: acc.publishedAt,
        valuesByBorough: acc.valuesByBorough,
      });
    }
  }

  complete.sort((a, b) => a.indicatorId.localeCompare(b.indicatorId));
  return complete;
}
