import Link from "next/link";

import {
  activeFilterCount,
  FILTER_PARAM_KEYS,
  type FilterParamKey,
} from "@/lib/entries/filter-options";
import type { EntryFilters } from "@/lib/entries/queries";

const FILTER_LABELS: Record<FilterParamKey, string> = {
  q: "Search",
  borough: "Borough",
  category: "Category",
  stage: "Stage",
  cost: "Cost",
};

/**
 * A server-rendered summary of the directory's URL-backed filter state.
 * Each chip removes only its own filter while preserving every other active
 * value, making combined searches easy to understand and refine.
 */
export function ActiveFilters({ filters }: { filters: EntryFilters }) {
  const count = activeFilterCount(filters);
  if (count === 0) return null;

  return (
    <div className="mt-4 border-t border-slate-200 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-1 text-sm font-medium text-slate-700">
          {count} active {count === 1 ? "filter" : "filters"}
        </p>
        {FILTER_PARAM_KEYS.map((key) => {
          const value = filters[key];
          if (value === undefined) return null;

          return (
            <Link
              key={key}
              href={hrefWithout(filters, key)}
              aria-label={`Remove ${FILTER_LABELS[key]} filter: ${value}`}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 text-sm font-medium text-blue-950 transition hover:border-blue-300 hover:bg-blue-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <span>
                <span className="text-blue-700">{FILTER_LABELS[key]}:</span>{" "}
                {value}
              </span>
              <span aria-hidden="true" className="text-lg leading-none">
                ×
              </span>
            </Link>
          );
        })}
        <Link
          href="/directory"
          className="inline-flex min-h-10 items-center px-2 text-sm font-semibold text-blue-800 underline decoration-blue-300 underline-offset-4 hover:text-blue-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          Clear all
        </Link>
      </div>
    </div>
  );
}

function hrefWithout(filters: EntryFilters, omitted: FilterParamKey): string {
  const params = new URLSearchParams();
  for (const key of FILTER_PARAM_KEYS) {
    if (key === omitted) continue;
    const value = filters[key];
    if (value !== undefined) params.set(key, value);
  }
  const query = params.toString();
  return query ? `/directory?${query}` : "/directory";
}
