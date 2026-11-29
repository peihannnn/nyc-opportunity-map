import { describe, expect, it } from "vitest";
import fc from "fast-check";

import {
  QUEUE_THRESHOLD_DAYS,
  STALE_THRESHOLD_DAYS,
  daysSinceVerified,
  isDueForReverification,
  isStale,
} from "./stale";

/**
 * Feature: opportunity-map, Property 4: stale-queue-thresholds
 *
 * Property 4: Stale and queue thresholds are applied consistently.
 *
 * For any `last_verified_at` and any current timestamp, the stale-data warning
 * fires if and only if the gap is >= 180 days, and the admin re-verification
 * queue flag fires if and only if the gap is >= 150 days — both computed from
 * the SAME `last_verified_at` field. Because 180 > 150, anything stale is also
 * (at least) due for re-verification, so the two predicates never contradict.
 */

const NUM_RUNS = 100;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// A broad but bounded range of "now" timestamps.
const nowArb = fc
  .date({
    min: new Date("2020-01-01T00:00:00Z"),
    max: new Date("2035-12-31T00:00:00Z"),
  })
  .filter((d) => !Number.isNaN(d.getTime()));

// Gap in whole days from a few years stale to a year in the future (negative).
const gapDaysArb = fc.integer({ min: -365, max: 365 * 3 });

describe("Property 4: stale and queue thresholds are consistent", () => {
  it("stale fires iff gap >= 180 days (same field as queue)", () => {
    fc.assert(
      fc.property(nowArb, gapDaysArb, (now, gapDays) => {
        const verified = new Date(now.getTime() - gapDays * MS_PER_DAY);
        const elapsed = daysSinceVerified(verified, now);

        // The predicate must agree exactly with the elapsed-day computation.
        expect(isStale(verified, now)).toBe(elapsed >= STALE_THRESHOLD_DAYS);
        expect(isDueForReverification(verified, now)).toBe(
          elapsed >= QUEUE_THRESHOLD_DAYS,
        );
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("anything stale is also due for re-verification (180 > 150)", () => {
    fc.assert(
      fc.property(nowArb, gapDaysArb, (now, gapDays) => {
        const verified = new Date(now.getTime() - gapDays * MS_PER_DAY);
        if (isStale(verified, now)) {
          expect(isDueForReverification(verified, now)).toBe(true);
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("is exact at both boundaries", () => {
    const now = new Date("2026-07-01T00:00:00Z");
    const atStale = new Date(now.getTime() - STALE_THRESHOLD_DAYS * MS_PER_DAY);
    const beforeStale = new Date(
      now.getTime() - (STALE_THRESHOLD_DAYS - 1) * MS_PER_DAY,
    );
    const atQueue = new Date(now.getTime() - QUEUE_THRESHOLD_DAYS * MS_PER_DAY);
    const beforeQueue = new Date(
      now.getTime() - (QUEUE_THRESHOLD_DAYS - 1) * MS_PER_DAY,
    );

    expect(isStale(atStale, now)).toBe(true);
    expect(isStale(beforeStale, now)).toBe(false);
    expect(isDueForReverification(atQueue, now)).toBe(true);
    expect(isDueForReverification(beforeQueue, now)).toBe(false);
  });
});
