import type { Metadata } from "next";
import Link from "next/link";

import {
  ComparisonChart,
  type ChartRow,
} from "@/components/comparison/ComparisonChart";
import { ComparisonTable } from "@/components/comparison/ComparisonTable";
import { ContextIndicatorPanel } from "@/components/comparison/ContextIndicatorPanel";
import type { CompleteIndicator } from "@/lib/context-indicators/queries";
import { getCompleteContextIndicators } from "@/lib/context-indicators/server-queries";
import {
  buildBoroughCategoryMatrix,
  type BoroughCategoryMatrix,
} from "@/lib/comparison/aggregate";
import type { Entry } from "@/lib/db/schema";
import {
  parseFilters,
  type RawSearchParams,
} from "@/lib/entries/filter-options";
import { getEntries } from "@/lib/entries/server-queries";

/**
 * Comparison View (`/comparison`).
 *
 * A Server Component that compares CURRENTLY CATALOGED public programs across
 * the five boroughs and the five categories. It uses the SAME protected query
 * layer the Directory uses (`getEntries`), so hidden and retired entries can
 * never appear in or affect any count.
 *
 * Everything shown is a plain count. There is deliberately no composite score,
 * opportunity index, "best/worst" borough ranking, or causal claim. A coverage
 * disclaimer and a plain-language explanation sit next to the numbers
 * (Requirement 3.6), and the accessible table is the authoritative text
 * alternative to the chart (Requirement 7.6).
 */

export const metadata: Metadata = {
  title: "Compare boroughs — Opportunity Map",
  description:
    "Compare how many programs are currently cataloged across NYC boroughs and categories. Plain counts only — no scores or rankings.",
};

// DB-backed and filter-dependent; render per request.
export const dynamic = "force-dynamic";

export default async function ComparisonPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const resolved = await searchParams;
  const filters = parseFilters(resolved);

  // Preserve the active filters when linking to the other public views.
  const params = new URLSearchParams();
  if (filters.q !== undefined) params.set("q", filters.q);
  if (filters.borough !== undefined) params.set("borough", filters.borough);
  if (filters.category !== undefined) params.set("category", filters.category);
  if (filters.stage !== undefined) params.set("stage", filters.stage);
  if (filters.cost !== undefined) params.set("cost", filters.cost);
  const qs = params.toString();
  const directoryHref = qs ? `/directory?${qs}` : "/directory";
  const mapHref = qs ? `/map?${qs}` : "/map";

  let entries: Entry[];
  let indicators: CompleteIndicator[];
  try {
    [entries, indicators] = await Promise.all([
      getEntries(filters),
      getCompleteContextIndicators(),
    ]);
  } catch (error) {
    console.error("Comparison query failed:", error);
    return <ComparisonError directoryHref={directoryHref} />;
  }

  const matrix = buildBoroughCategoryMatrix(entries);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          Compare boroughs
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-gray-600 sm:text-base">
          How many programs are currently cataloged in each borough, broken down
          by category.
        </p>
        <nav
          aria-label="Other views"
          className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm"
        >
          <Link
            href={directoryHref}
            className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            {qs
              ? "Back to the directory (keeps your filters)"
              : "Browse the full directory"}
          </Link>
          <Link
            href={mapHref}
            className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Map view
          </Link>
        </nav>
      </header>

      {/* Coverage disclaimer sits directly next to the counts (Requirement 3.6). */}
      <p
        role="note"
        className="mb-6 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
      >
        These are counts of programs currently listed in this directory, not the
        total number of opportunities in any borough and not a measure of need.
        A higher or lower count does not mean a borough is &ldquo;better&rdquo;
        or &ldquo;worse&rdquo;; it reflects what has been cataloged from
        available public data so far.
      </p>

      {matrix.total === 0 ? (
        <div
          role="status"
          className="flex min-h-[240px] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50 p-6 text-center"
        >
          <p className="font-semibold text-gray-900">
            No programs match your filters
          </p>
          <p className="text-sm text-gray-600">
            There is nothing to compare with the current filters. Try broadening
            them in the{" "}
            <Link
              href={directoryHref}
              className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900"
            >
              directory
            </Link>
            .
          </p>
        </div>
      ) : (
        <>
          <section aria-labelledby="chart-heading" className="mb-8">
            <h2
              id="chart-heading"
              className="mb-3 text-lg font-semibold text-gray-900"
            >
              Programs by borough and category
            </h2>
            <ComparisonChart
              data={toChartRows(matrix)}
              categories={matrix.categories}
            />
          </section>

          <section aria-labelledby="table-heading" className="mb-8">
            <h2
              id="table-heading"
              className="mb-3 text-lg font-semibold text-gray-900"
            >
              Counts (text alternative)
            </h2>
            <ComparisonTable matrix={matrix} />
            {matrix.outsideFiveBoroughs > 0 ? (
              <p className="mt-2 text-xs text-gray-600">
                {matrix.outsideFiveBoroughs} additional program
                {matrix.outsideFiveBoroughs === 1 ? "" : "s"} serve the city
                broadly (e.g. citywide) and are not attributed to a single
                borough, so they are not included in the borough rows above.
              </p>
            ) : null}
          </section>
        </>
      )}

      <section aria-labelledby="context-heading" className="mb-8">
        <h2
          id="context-heading"
          className="mb-3 text-lg font-semibold text-gray-900"
        >
          Context for scale
        </h2>
        <ContextIndicatorPanel indicators={indicators} />
      </section>

      <section
        aria-labelledby="explain-heading"
        className="rounded-lg border border-gray-200 bg-gray-50 p-4"
      >
        <h2
          id="explain-heading"
          className="text-base font-semibold text-gray-900"
        >
          What this view does and does not show
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-700">
          <li>
            It shows how many programs are <strong>currently cataloged</strong>{" "}
            here in each borough and category — a simple count.
          </li>
          <li>
            It does <strong>not</strong> rank boroughs, score them, or combine
            anything into an &ldquo;opportunity index.&rdquo;
          </li>
          <li>
            A larger count is not proof of more real opportunity, and a smaller
            count is not proof of less. Coverage is uneven and still growing.
          </li>
          <li>
            Nothing here should be read as a cause-and-effect claim about access
            or outcomes in any neighborhood.
          </li>
        </ul>
      </section>
    </main>
  );
}

/** Flatten the matrix into Recharts rows: one row per borough. */
function toChartRows(matrix: BoroughCategoryMatrix): ChartRow[] {
  return matrix.boroughs.map((borough) => {
    const row: ChartRow = { borough };
    for (const category of matrix.categories) {
      row[category] = matrix.counts[borough][category];
    }
    return row;
  });
}

function ComparisonError({ directoryHref }: { directoryHref: string }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-16 text-center sm:px-6 lg:px-8">
      <h1 className="text-xl font-semibold text-gray-900">
        Something went wrong loading the comparison
      </h1>
      <p className="mt-2 text-sm text-gray-600">
        You can still browse every program in the directory.
      </p>
      <Link
        href={directoryHref}
        className="mt-4 inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
      >
        Go to the directory
      </Link>
    </main>
  );
}
