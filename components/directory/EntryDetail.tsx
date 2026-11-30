import Link from "next/link";

import type { Entry } from "@/lib/db/schema";
import {
  applicationStatusClass,
  formatDeadline,
} from "@/lib/entries/actionable";
import { isStale } from "@/lib/entries/stale";

import { ExternalLink } from "./ExternalLink";
import { StaleWarning } from "./StaleWarning";

/**
 * Presentational Entry detail view (Requirement 1.5, 1.7, 4.1).
 *
 * Renders every required field verbatim from the Entry, with no paraphrasing of
 * eligibility notes (Requirement 1.7). It is a pure, data-in component with no
 * database access, so it can be render-tested directly (Property 8). The owning
 * page (`app/directory/[id]/page.tsx`) handles fetching, 404, and ISR.
 *
 * Fields shown: program name, organization, category, location/service area,
 * eligible stages, cost classification, full description, eligibility notes
 * (when present), tags (when present), website link, and the Source Record
 * (source organization, source URL, last-verified date). The stale-data banner
 * appears above the content when the entry is >= 180 days unverified.
 */

/** Formats a Date as a full UTC calendar date, e.g. "November 28, 2026". */
function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** A labelled field block; renders the label and its value as readable text. */
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-sm font-medium text-gray-500">{label}</dt>
      <dd className="mt-1 text-gray-900">{children}</dd>
    </div>
  );
}

export function EntryDetail({ entry }: { entry: Entry }) {
  const location = entry.neighborhood
    ? `${entry.neighborhood}, ${entry.borough}`
    : entry.borough;
  const stale = isStale(entry.lastVerifiedAt);

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <nav className="mb-6">
        <Link
          href="/directory"
          className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <span aria-hidden="true">←</span>
          Back to directory
        </Link>
      </nav>

      {stale ? (
        <div className="mb-6">
          <StaleWarning lastVerifiedAt={entry.lastVerifiedAt} />
        </div>
      ) : null}

      <header className="mb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-900">
            {entry.category}
          </span>
          <span className="inline-flex items-center rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-900">
            {entry.costClassification}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${applicationStatusClass(entry.applicationStatus)}`}
          >
            {entry.applicationStatus}
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          {entry.programName}
        </h1>
        <p className="mt-1 text-lg text-gray-700">{entry.organizationName}</p>
      </header>

      <section
        aria-labelledby="next-step-heading"
        className="mb-8 rounded-xl border border-blue-200 bg-blue-50 p-5"
      >
        <h2
          id="next-step-heading"
          className="text-lg font-semibold text-slate-950"
        >
          Application and commitment
        </h2>
        <dl className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Application status">{entry.applicationStatus}</Field>
          <Field label="Deadline">{formatDeadline(entry)}</Field>
          <Field label="Schedule or time commitment">
            {entry.scheduleSummary}
          </Field>
          <Field label="Format">{entry.deliveryFormat}</Field>
          <Field label="Pay or stipend">{entry.compensationSummary}</Field>
        </dl>

        <div className="mt-5 border-t border-blue-200 pt-5">
          {entry.directNextStepUrl ? (
            <ExternalLink
              href={entry.directNextStepUrl}
              className="inline-flex min-h-12 items-center justify-center gap-1 rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Apply or enroll on the official site
            </ExternalLink>
          ) : (
            <div>
              <p className="font-semibold text-slate-900">
                Direct next step: Not confirmed
              </p>
              <p className="mt-1 text-sm leading-6 text-slate-700">
                Review the official program page for the latest application or
                enrollment instructions.
              </p>
            </div>
          )}
        </div>
      </section>

      <section aria-label="Program description" className="mb-8">
        <h2 className="sr-only">Description</h2>
        <p className="whitespace-pre-line text-base leading-relaxed text-gray-800">
          {entry.description}
        </p>
      </section>

      <dl className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Field label="Category">{entry.category}</Field>
        <Field label="Cost">{entry.costClassification}</Field>
        <Field label="Location / service area">{location}</Field>
        <Field label="Eligible stages">
          {entry.stageEligibility.join(", ")}
        </Field>
      </dl>

      {entry.eligibilityNotes ? (
        <section aria-labelledby="eligibility-heading" className="mt-8">
          <h2
            id="eligibility-heading"
            className="text-sm font-medium text-gray-500"
          >
            Eligibility notes
          </h2>
          {/* Verbatim from the source organization — never paraphrased. */}
          <p className="mt-1 whitespace-pre-line text-gray-900">
            {entry.eligibilityNotes}
          </p>
        </section>
      ) : null}

      {entry.tags && entry.tags.length > 0 ? (
        <section aria-labelledby="tags-heading" className="mt-8">
          <h2 id="tags-heading" className="text-sm font-medium text-gray-500">
            Tags
          </h2>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {entry.tags.map((tag) => (
              <li
                key={tag}
                className="rounded bg-gray-100 px-2 py-0.5 text-sm text-gray-700"
              >
                {tag}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="links-heading" className="mt-8">
        <h2 id="links-heading" className="text-sm font-medium text-gray-500">
          Program website
        </h2>
        <p className="mt-1">
          <ExternalLink href={entry.websiteUrl}>
            Visit the program website
          </ExternalLink>
        </p>
      </section>

      <section
        aria-labelledby="source-heading"
        className="mt-8 rounded-lg border border-gray-200 bg-gray-50 p-4"
      >
        <h2 id="source-heading" className="text-sm font-semibold text-gray-700">
          Source record
        </h2>
        <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Source organization">{entry.sourceOrgName}</Field>
          <Field label="Last verified">
            <time dateTime={entry.lastVerifiedAt.toISOString()}>
              {formatDate(entry.lastVerifiedAt)}
            </time>
          </Field>
          <Field label="Source page">
            <ExternalLink href={entry.sourceUrl}>
              View the original source
            </ExternalLink>
          </Field>
        </dl>
        <p className="mt-4 text-sm text-gray-600">
          Learn how we source and verify this information on our{" "}
          <Link
            href="/data-sources"
            className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            data sources &amp; limitations
          </Link>{" "}
          page.
        </p>
      </section>
    </article>
  );
}
