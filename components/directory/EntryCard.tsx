import Link from "next/link";

import type { Entry } from "@/lib/db/schema";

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

  return (
    <li className="h-full list-none">
      <Link
        href={`/directory/${entry.id}`}
        className="flex h-full flex-col rounded-lg border border-gray-200 bg-white p-5 shadow-sm transition hover:border-gray-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-900">
            {entry.category}
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${costClass}`}
          >
            {entry.costClassification}
          </span>
        </div>

        <h2 className="text-lg font-semibold leading-snug text-gray-900">
          {entry.programName}
        </h2>
        <p className="mt-0.5 text-sm text-gray-600">{entry.organizationName}</p>

        <p className="mt-2 line-clamp-3 text-sm text-gray-700">
          {entry.description}
        </p>

        <div className="mt-auto pt-3">
          <p className="flex items-center gap-1 text-sm font-medium text-gray-800">
            <span aria-hidden="true">📍</span>
            <span>
              <span className="sr-only">Location: </span>
              {location}
            </span>
          </p>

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
      </Link>
    </li>
  );
}
