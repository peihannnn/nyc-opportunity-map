import { daysSinceVerified } from "@/lib/entries/stale";

/**
 * Visible stale-data warning shown on an Entry detail page when the entry has
 * not been verified for >= 180 days (Requirement 4.4).
 *
 * This component only renders the banner; the caller decides whether to render
 * it at all (via `isStale`). It states how long ago the entry was last
 * verified so the Explorer can judge how much to trust it. `role="alert"`
 * announces it to assistive technology without requiring a color cue
 * (Requirement 8.6 — color is not the sole signal; an icon and text carry the
 * meaning).
 */
export function StaleWarning({ lastVerifiedAt }: { lastVerifiedAt: Date }) {
  const days = daysSinceVerified(lastVerifiedAt);

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-amber-900"
    >
      <span aria-hidden="true" className="text-lg leading-none">
        ⚠️
      </span>
      <div>
        <p className="font-semibold">This information may be out of date</p>
        <p className="mt-1 text-sm">
          This entry was last verified {days} days ago. Details such as
          eligibility, cost, and deadlines may have changed. Please confirm with
          the program directly using the links below.
        </p>
      </div>
    </div>
  );
}
