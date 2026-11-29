import { describe, expect, it } from "vitest";

import {
  QUEUE_THRESHOLD_DAYS,
  STALE_THRESHOLD_DAYS,
  daysSinceVerified,
  isDueForReverification,
  isStale,
} from "./stale";

/**
 * Unit tests for the freshness thresholds (Requirement 4.4, 6.5/9.2).
 *
 * The task calls out the exact boundary behavior for the stale warning:
 * 179 days -> no warning, 180 days -> warning, 181 days -> warning. The rule is
 * `now - last_verified_at >= 180 days`, so the boundary day itself is stale.
 * The queue threshold (150 days) uses the same ">=" boundary rule.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** A fixed "now" and a verified date exactly `days` before it. */
function verifiedDaysAgo(days: number): { verified: Date; now: Date } {
  const now = new Date("2026-07-01T12:00:00Z");
  const verified = new Date(now.getTime() - days * MS_PER_DAY);
  return { verified, now };
}

describe("daysSinceVerified", () => {
  it("counts whole elapsed days", () => {
    const { verified, now } = verifiedDaysAgo(42);
    expect(daysSinceVerified(verified, now)).toBe(42);
  });

  it("clamps a future verification date to 0", () => {
    const now = new Date("2026-07-01T00:00:00Z");
    const future = new Date("2026-08-01T00:00:00Z");
    expect(daysSinceVerified(future, now)).toBe(0);
  });

  it("accepts ISO strings", () => {
    expect(
      daysSinceVerified("2026-01-01T00:00:00Z", "2026-01-11T00:00:00Z"),
    ).toBe(10);
  });
});

describe("isStale — 180-day boundary", () => {
  it("is NOT stale at 179 days", () => {
    const { verified, now } = verifiedDaysAgo(179);
    expect(isStale(verified, now)).toBe(false);
  });

  it("IS stale at exactly 180 days", () => {
    const { verified, now } = verifiedDaysAgo(STALE_THRESHOLD_DAYS);
    expect(isStale(verified, now)).toBe(true);
  });

  it("IS stale at 181 days", () => {
    const { verified, now } = verifiedDaysAgo(181);
    expect(isStale(verified, now)).toBe(true);
  });
});

describe("isDueForReverification — 150-day boundary", () => {
  it("is NOT due at 149 days", () => {
    const { verified, now } = verifiedDaysAgo(149);
    expect(isDueForReverification(verified, now)).toBe(false);
  });

  it("IS due at exactly 150 days", () => {
    const { verified, now } = verifiedDaysAgo(QUEUE_THRESHOLD_DAYS);
    expect(isDueForReverification(verified, now)).toBe(true);
  });
});
