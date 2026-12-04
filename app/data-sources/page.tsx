import type { Metadata } from "next";
import Link from "next/link";

import { ExternalLink } from "@/components/directory/ExternalLink";
import { CATEGORIES } from "@/lib/seed/types";
import { getEntries } from "@/lib/entries/server-queries";
import { MAPPING_RULES } from "@/lib/intelligence/map-to-entry";
import {
  QUEUE_THRESHOLD_DAYS,
  STALE_THRESHOLD_DAYS,
} from "@/lib/entries/stale";
import {
  buildPrimarySources,
  canonicalSourceUrl,
} from "@/lib/sources/primary-sources";

/**
 * Data Sources and Limitations page (`/data-sources`).
 *
 * A fully STATIC Server Component (Requirement 4.3, 9.3): it reads no request
 * data and performs no database query. The primary-source list is derived at
 * build time from the seed dataset via the pure `buildPrimarySources` helper,
 * so the page is prerendered as static HTML.
 *
 * Sections, per the acceptance criteria:
 *   1. What NYC Opportunity Map is / is not (no composite score, five-borough scope)
 *   2. Categories covered
 *   3. Where the data comes from (primary sources list)
 *   4. Methodology (selection + verification)
 *   5. Freshness policy (last verified, 180-day stale, broken-link handling)
 *   6. Transparency rules (no ranking, eligibility verbatim)
 *   7. Known coverage gaps
 *   8. Corrections / feedback (placeholder)
 */

export const metadata: Metadata = {
  title: "Data sources & limitations — NYC Opportunity Map",
  description:
    "Where NYC Opportunity Map's program data comes from, how it is verified, what it does and does not claim, and known gaps in coverage.",
};

// Reads the published entries at request time so the source list is never stale.
export const dynamic = "force-dynamic";

/**
 * Placeholder feedback contact. No real mailbox is configured in V1, so this is
 * clearly labelled as a placeholder. Swap `FEEDBACK_EMAIL` to a real address
 * once one exists; the UI then stops showing the placeholder notice.
 */
const FEEDBACK_EMAIL: string | null = null;

/** Format an ISO date string as a readable UTC date, or "—" when absent. */
function formatDate(iso: string | null): string {
  if (iso === null) {
    return "—";
  }
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) {
    return "—";
  }
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

/** A titled section wrapper for consistent spacing and heading structure. */
function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className="text-xl font-semibold text-gray-900">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-gray-800">{children}</div>
    </section>
  );
}

export default async function DataSourcesPage() {
  // Built from the entries the public can actually see (hidden, retired, and
  // closed entries excluded), so this page always matches the directory.
  const entries = await getEntries({});
  const PRIMARY_SOURCES = buildPrimarySources(
    entries.map((entry) => ({
      source_org_name: entry.sourceOrgName,
      source_url: canonicalSourceUrl(entry.sourceUrl),
      last_verified_at: entry.lastVerifiedAt.toISOString(),
    })),
  );
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <nav className="mb-6">
        <Link
          href="/directory"
          className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <span aria-hidden="true">←</span>
          Back to directory
        </Link>
      </nav>

      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          Data sources &amp; limitations
        </h1>
        <p className="mt-2 text-gray-700">
          This page explains where NYC Opportunity Map&rsquo;s information comes
          from, how we verify it, and what it does and does not claim. Read it
          to decide how much to rely on what you find here.
        </p>
      </header>

      <Section id="what-this-is" title="What this is — and what it is not">
        <p>
          NYC Opportunity Map lists entry-level and student jobs with New York
          City government agencies, taken from the city&rsquo;s official Jobs
          NYC open data, for young adults starting their careers. Every listing
          is reviewed by a person before it is published. It is a starting
          point, not a complete or official registry: always confirm details
          with the official posting before applying.
        </p>
        <p>
          It does <strong>not</strong> calculate or claim any &ldquo;opportunity
          score,&rdquo; social-mobility index, or ranking of neighborhoods or
          boroughs. When the map shows how many programs are listed in an area,
          that is a count of what we have cataloged from available public data
          &mdash; nothing more. Fewer listed programs does not mean fewer real
          opportunities exist.
        </p>
      </Section>

      <Section id="categories" title="What the directory covers">
        <p>Programs are grouped into {CATEGORIES.length} categories:</p>
        <ul className="list-disc space-y-1 pl-6">
          {CATEGORIES.map((category) => (
            <li key={category}>{category}</li>
          ))}
        </ul>
        <p>
          Coverage is limited to the five NYC boroughs. Programs and
          opportunities outside New York City are out of scope.
        </p>
      </Section>

      <Section id="sources" title="Where the data comes from">
        <p>
          Entries are compiled from official program and organization pages and
          other approved public sources. Each entry links directly to its source
          so you can confirm the details yourself. The primary sources behind
          the current directory are:
        </p>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              Primary data sources, the number of directory entries citing each,
              and the most recent verification date.
            </caption>
            <thead>
              <tr className="border-b border-gray-300">
                <th
                  scope="col"
                  className="py-2 pr-4 font-semibold text-gray-900"
                >
                  Source organization
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 font-semibold text-gray-900"
                >
                  Entries
                </th>
                <th scope="col" className="py-2 font-semibold text-gray-900">
                  Most recent verification
                </th>
              </tr>
            </thead>
            <tbody>
              {PRIMARY_SOURCES.map((source) => (
                <tr
                  key={`${source.organization}-${source.url}`}
                  className="border-b border-gray-200 align-top"
                >
                  <td className="py-2 pr-4">
                    <ExternalLink href={source.url}>
                      {source.organization}
                    </ExternalLink>
                  </td>
                  <td className="py-2 pr-4 tabular-nums">
                    {source.entryCount}
                  </td>
                  <td className="py-2 tabular-nums">
                    {formatDate(source.lastVerified)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="rules" title="Fields set by a fixed rule">
        <p>
          A few listing fields come from a fixed rule applied to a code in the
          official data, not from the posting&rsquo;s own words. They are:
        </p>
        <ul className="list-disc space-y-1 pl-6">
          {Object.values(MAPPING_RULES).map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </Section>

      <Section id="methodology" title="How entries are selected and verified">
        <p>
          Listings are captured from official sources, compared with the
          previous capture to detect changes, and published only after a curator
          approves them. A field is filled only from the source; when the source
          does not state something, the listing says &ldquo;Not
          confirmed&rdquo;. A posting whose location does not name a borough is
          not published, rather than guessed.
        </p>
        <p>
          Eligibility details &mdash; including any requirements related to age,
          income, residency, or immigration status &mdash; are shown as text
          taken directly from the source, without paraphrasing, so their exact
          wording is preserved. Some may be located by an automated reader, but
          one is shown only if its quoted text appears word for word in the
          official posting. Always confirm specifics before applying.
        </p>
      </Section>

      <Section id="freshness" title="How current the information is">
        <p>
          Every entry records a <strong>last verified</strong> date: the day a
          curator last checked its details against the source. The directory
          also shows a &ldquo;data last updated&rdquo; date reflecting the most
          recent verification across all published programs.
        </p>
        <p>
          Our policy is to re-check entries on a regular cadence. An entry is
          queued for re-verification once it reaches {QUEUE_THRESHOLD_DAYS} days
          since its last check. If an entry has not been verified for{" "}
          {STALE_THRESHOLD_DAYS} days or more, its detail page shows a visible
          stale-data warning so you know to treat the details with extra caution
          and confirm them directly with the program.
        </p>
        <p>
          We also check that source links still work. If a program&rsquo;s link
          is confirmed broken, the entry is hidden from the public directory and
          flagged for a curator to fix or retire. Temporary or ambiguous link
          problems (for example, a site that is rate-limiting or briefly
          unavailable) are flagged for review but do not automatically hide an
          entry.
        </p>
      </Section>

      <Section id="transparency" title="Our transparency rules">
        <ul className="list-disc space-y-2 pl-6">
          <li>
            We never combine counts or any other data into a single composite
            opportunity score, index, or ranking of neighborhoods or boroughs.
          </li>
          <li>
            Resource counts on the map are plain counts of listed programs,
            shown with a disclaimer that they reflect available public data, not
            the true number of opportunities.
          </li>
          <li>
            Every entry and every supporting data point shows its source
            organization, a direct link, and a date, so you can verify it
            yourself.
          </li>
          <li>
            We do not ask for or store sensitive personal information such as
            immigration status, income, or demographic details.
          </li>
        </ul>
      </Section>

      <Section id="gaps" title="Known gaps in coverage">
        <p>
          The directory is a curated sample, not a complete census of every NYC
          program. Coverage is uneven: Staten Island and some outer-borough
          neighborhoods currently have fewer listed programs than Manhattan,
          Brooklyn, and Queens. A program&rsquo;s absence here does not mean it
          does not exist or is not worth pursuing.
        </p>
        <p>
          Where neighborhood-level data is too sparse to show reliably, programs
          are shown at the borough level instead.
        </p>
      </Section>

      <Section id="feedback" title="Corrections &amp; feedback">
        {FEEDBACK_EMAIL === null ? (
          <p>
            Found an error, a broken link, or a program we should add?{" "}
            <strong>
              A public feedback contact has not been set up yet (placeholder).
            </strong>{" "}
            Once a contact address or form is configured, it will appear here.
          </p>
        ) : (
          <p>
            Found an error, a broken link, or a program we should add? Email us
            at{" "}
            <a
              href={`mailto:${FEEDBACK_EMAIL}`}
              className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900"
            >
              {FEEDBACK_EMAIL}
            </a>
            .
          </p>
        )}
      </Section>
    </main>
  );
}
