import Link from "next/link";

import { emptyStateMessage } from "@/lib/entries/empty-state";
import type { EntryFilters } from "@/lib/entries/queries";

/**
 * Shown in place of the results grid when no entries match (Requirement 1.6).
 *
 * The copy is computed by the pure `emptyStateMessage` helper so the wording
 * can be unit-tested without a DOM renderer. When any filter is active, a
 * "Clear all filters" link back to the bare `/directory` URL is offered as a
 * one-click way to broaden the search.
 */
export function EmptyState({ filters }: { filters: EntryFilters }) {
  const { title, suggestion } = emptyStateMessage(filters);
  const anyActive =
    filters.q !== undefined ||
    filters.borough !== undefined ||
    filters.category !== undefined ||
    filters.stage !== undefined ||
    filters.cost !== undefined;

  return (
    <div
      className="flex flex-col items-center rounded-lg border border-dashed border-gray-300 bg-gray-50 px-6 py-12 text-center"
      role="status"
    >
      <p className="text-lg font-semibold text-gray-900">{title}</p>
      <p className="mt-2 max-w-md text-sm text-gray-600">{suggestion}</p>
      {anyActive ? (
        <Link
          href="/directory"
          className="mt-4 inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          Clear all filters
        </Link>
      ) : null}
    </div>
  );
}
