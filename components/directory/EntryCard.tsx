import Link from "next/link";

import type { Entry } from "@/lib/db/schema";
import {
  applicationStatusClass,
  formatDeadline,
} from "@/lib/entries/actionable";

import { ExternalLink } from "./ExternalLink";

/**
 * Card summary for a single directory Entry.
 *
 * A presentational Server Component rendering the fields called for by the
 * design: program name, organization, a category badge, borough, and cost,
 * plus optional `tags` chips when present. The whole card links to the Entry
 * detail page (`/directory/[id]`, built in Task 11).
 */

/** Tailwind classes for each cost badge, chosen for >= 4.5:1 contrast on white. */
const COST_BADGE_CLASS: Record<string, string> = {
  Free: "bg-green-100 text-green-900",
  "Low-Cost": "bg-amber-100 text-amber-900",
  Paid: "bg-slate-200 text-slate-900",
};

export function EntryCard({ entry }: { entry: Entry }) {
  const costClass =
    COST_BADGE_CLASS[entry.costClassification] ?? COST_BADGE_CLASS.Paid;
  const location = entry.neighborhood
    ? `${entry.neighborhood}, ${entry.borough}`
    : entry.borough;
  const opportunityKind =
    entry.costClassification === "Paid"
      ? "Paid opportunity"
      : entry.costClassification === "Free" &&
          entry.category === "Career-Readiness Programs"
        ? "Free career training"
        : "Community opportunity";

  return (
    <li className="h-full list-none">
      <article className="flex h-full flex-col rounded-[var(--radius-card)] border border-gray-200 bg-white p-5 shadow-[var(--shadow-card)] transition hover:border-gray-300 motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-[var(--shadow-lift)]">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-950">
            {opportunityKind}
          </span>
          <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-900">
            {entry.category}
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${costClass}`}
          >
            {entry.costClassification}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${applicationStatusClass(entry.applicationStatus)}`}
          >
            {entry.applicationStatus}
          </span>
        </div>

        <h2 className="text-lg font-semibold leading-snug text-gray-900">
          <Link
            href={`/directory/${entry.id}`}
            className="rounded-sm hover:text-blue-800 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {entry.programName}
          </Link>
        </h2>
        <p className="mt-0.5 text-sm text-gray-600">{entry.organizationName}</p>

        <p className="mt-2 line-clamp-3 text-sm text-gray-700">
          {entry.description}
        </p>

        <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4 text-sm text-slate-700">
          <p className="flex items-center gap-1 text-sm font-medium text-gray-800">
            <span aria-hidden="true">📍</span>
            <span>
              <span className="sr-only">Location: </span>
              {location}
            </span>
          </p>

          <DecisionFact label="Format" value={entry.deliveryFormat} />
          <DecisionFact
            label="Eligibility"
            value={entry.eligibilityNotes ?? entry.stageEligibility.join(", ")}
          />
          <DecisionFact label="Deadline" value={formatDeadline(entry)} />
          <DecisionFact label="Schedule" value={entry.scheduleSummary} />
          <DecisionFact
            label="Pay or stipend"
            value={entry.compensationSummary}
          />
          <DecisionFact
            label="Verified"
            value={entry.lastVerifiedAt.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              timeZone: "UTC",
            })}
          />

          {entry.tags && entry.tags.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {entry.tags.slice(0, 5).map((tag) => (
                <li
                  key={tag}
                  className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700"
                >
                  {tag}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="mt-auto flex flex-col gap-2 pt-5 sm:flex-row">
          <Link
            href={`/directory/${entry.id}`}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-blue-200 px-3 text-sm font-semibold text-blue-800 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            View details
          </Link>
          {entry.directNextStepUrl ? (
            <ExternalLink
              href={entry.directNextStepUrl}
              className="inline-flex min-h-11 items-center justify-center gap-1 rounded-md bg-blue-700 px-3 text-sm font-semibold text-white hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Apply or enroll
            </ExternalLink>
          ) : (
            <span className="inline-flex min-h-11 items-center justify-center rounded-md bg-slate-100 px-3 text-sm font-semibold text-slate-600">
              Next step not confirmed
            </span>
          )}
        </div>
      </article>
    </li>
  );
}

function DecisionFact({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span className="font-medium text-slate-900">{label}:</span> {value}
    </p>
  );
}
