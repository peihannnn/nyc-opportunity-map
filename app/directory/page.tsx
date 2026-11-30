import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/directory/EmptyState";
import { ActiveFilters } from "@/components/directory/ActiveFilters";
import { EntryCard } from "@/components/directory/EntryCard";
import { FilterBar } from "@/components/directory/FilterBar";
import { LastUpdated } from "@/components/directory/LastUpdated";
import { SearchInput } from "@/components/directory/SearchInput";
import type { Entry } from "@/lib/db/schema";
import {
  parseFilters,
  type RawSearchParams,
} from "@/lib/entries/filter-options";
import { getEntries, getLastUpdated } from "@/lib/entries/server-queries";

/**
 * Public Directory index (`/directory`).
 *
 * A Server Component that reads the URL query parameters (`q`, `borough`,
 * `category`, `stage`, `cost`), parses them into a validated `EntryFilters`,
 * and calls the protected `getEntries` wrapper plus `getLastUpdated`. All
 * filtering happens server-side and the state lives entirely in the URL
 * (stateless, deep-linkable, SEO-friendly — Requirement 5.1, 5.3), so this
 * component is read-only and performs no writes.
 *
 * Hidden/retired exclusion is enforced inside the query layer, so those entries
 * can never reach this page regardless of the filters supplied.
 */

export const metadata: Metadata = {
  title: "Directory — Opportunity Map",
  description:
    "Browse and search credible NYC learning, career-readiness, mentorship, community, and scholarship programs.",
};

// This page depends on live request query params and the database, so it must
// render dynamically rather than being statically cached.
export const dynamic = "force-dynamic";

export default async function DirectoryPage({
  searchParams,
}: {
  // Next.js 15: searchParams is a Promise.
  searchParams: Promise<RawSearchParams>;
}) {
  const resolved = await searchParams;
  const filters = parseFilters(resolved);

  // Carry the validated filters onto the other views' links so switching
  // views preserves the URL-based filter state (dropping any junk params).
  const viewParams = new URLSearchParams();
  if (filters.q !== undefined) viewParams.set("q", filters.q);
  if (filters.borough !== undefined) viewParams.set("borough", filters.borough);
  if (filters.category !== undefined)
    viewParams.set("category", filters.category);
  if (filters.stage !== undefined) viewParams.set("stage", filters.stage);
  if (filters.cost !== undefined) viewParams.set("cost", filters.cost);
  const viewQuery = viewParams.toString();
  const mapHref = viewQuery ? `/map?${viewQuery}` : "/map";
  const compareHref = viewQuery ? `/comparison?${viewQuery}` : "/comparison";

  let entries: Entry[];
  let lastUpdated: Date | null;
  try {
    [entries, lastUpdated] = await Promise.all([
      getEntries(filters),
      getLastUpdated(),
    ]);
  } catch (error) {
    // Log server-side; never surface a stack trace to the browser.
    console.error("Directory query failed:", error);
    return <DirectoryError />;
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          Opportunity Directory
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-gray-600 sm:text-base">
          Credible pathways to learning, work, and community support across the
          five NYC boroughs.
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Link
            href={mapHref}
            className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Map view
          </Link>
          <Link
            href={compareHref}
            className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Compare boroughs
          </Link>
          <Link
            href="/data-sources"
            className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Data sources &amp; limitations
          </Link>
        </p>
      </header>

      <section
        aria-label="Search and filter programs"
        className="mb-6 flex flex-col gap-4 rounded-lg border border-gray-200 bg-gray-50 p-4"
      >
        <SearchInput />
        <FilterBar />
        <ActiveFilters filters={filters} />
      </section>

      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gray-600" aria-live="polite">
          {entries.length === 0
            ? "No programs found"
            : `${entries.length} ${entries.length === 1 ? "program" : "programs"}`}
        </p>
        <LastUpdated date={lastUpdated} />
      </div>

      {entries.length === 0 ? (
        <EmptyState filters={filters} />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((entry) => (
            <EntryCard key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
    </main>
  );
}

/**
 * Friendly error state shown when the database query fails (per the design's
 * error-handling section). No stack trace reaches the browser.
 */
function DirectoryError() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-16 text-center sm:px-6 lg:px-8">
      <h1 className="text-xl font-semibold text-gray-900">
        Something went wrong loading programs
      </h1>
      <p className="mt-2 text-sm text-gray-600">Please try again.</p>
      <Link
        href="/directory"
        className="mt-4 inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
      >
        Retry
      </Link>
    </main>
  );
}
