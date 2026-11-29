/**
 * Freshness thresholds derived from an Entry's `last_verified_at`.
 *
 * Two thresholds are computed from the SAME `last_verified_at` field so the
 * public stale warning and the admin re-verification queue can never drift
 * apart (Property 4):
 *
 *   - STALE  (>= 180 days): the public Entry detail page shows a visible
 *     stale-data warning (Requirement 4.4).
 *   - QUEUE  (>= 150 days): the Admin Interface surfaces the Entry for
 *     re-verification before it goes stale (Requirement 6.5 / 9.2). The admin
 *     UI is not built here, but the threshold lives with the stale logic so a
 *     single helper is the source of truth for both.
 *
 * Both comparisons are "greater than or equal to": the boundary day itself
 * triggers the condition (exactly 180 days IS stale; exactly 179 days is not).
 */

export const STALE_THRESHOLD_DAYS = 180;
export const QUEUE_THRESHOLD_DAYS = 150;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Whole days elapsed between `lastVerifiedAt` and `now`, floored.
 *
 * A future `lastVerifiedAt` (gap would be negative) is clamped to 0 so a clock
 * skew or a mistakenly future verification date never spuriously trips a
 * threshold. Accepts `Date` or an ISO string for either argument.
 */
export function daysSinceVerified(
  lastVerifiedAt: Date | string,
  now: Date | string = new Date(),
): number {
  const verifiedMs = new Date(lastVerifiedAt).getTime();
  const nowMs = new Date(now).getTime();
  const gap = Math.floor((nowMs - verifiedMs) / MS_PER_DAY);
  return gap < 0 ? 0 : gap;
}

/**
 * True when the Entry is stale (>= 180 days since verification) and the public
 * stale-data warning must be shown.
 */
export function isStale(
  lastVerifiedAt: Date | string,
  now: Date | string = new Date(),
): boolean {
  return daysSinceVerified(lastVerifiedAt, now) >= STALE_THRESHOLD_DAYS;
}

/**
 * True when the Entry is due for re-verification (>= 150 days) and belongs in
 * the admin review queue. Exposed here so the stale and queue rules share one
 * `daysSinceVerified` computation.
 */
export function isDueForReverification(
  lastVerifiedAt: Date | string,
  now: Date | string = new Date(),
): boolean {
  return daysSinceVerified(lastVerifiedAt, now) >= QUEUE_THRESHOLD_DAYS;
}
