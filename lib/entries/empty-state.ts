import type { EntryFilters } from "./queries";
import { activeFilterCount } from "./filter-options";

/**
 * Builds the message shown when no entries match the active filters.
 *
 * Requirement 1.6: when nothing matches, show an explanatory message and
 * suggest broadening filters rather than rendering a blank screen. The exact
 * wording depends on what is currently active, so this pure helper computes it
 * from the parsed `EntryFilters`. It is kept separate from the component so the
 * wording can be unit-tested without a DOM renderer (the Vitest environment is
 * `node`).
 */

export interface EmptyStateMessage {
  /** Short headline, e.g. "No programs match your filters". */
  title: string;
  /** One-sentence suggestion for broadening the search. */
  suggestion: string;
}

/**
 * Compute the empty-state copy for a given filter set.
 *
 * - No active filters at all: the directory itself is empty (a data
 *   condition), so we don't suggest removing filters that don't exist.
 * - A search term with no other filters: suggest different keywords.
 * - Any structured filters active: suggest removing or broadening them.
 */
export function emptyStateMessage(filters: EntryFilters): EmptyStateMessage {
  const structuralCount =
    activeFilterCount(filters) - (filters.q !== undefined ? 1 : 0);
  const hasSearch = filters.q !== undefined;

  if (!hasSearch && structuralCount === 0) {
    return {
      title: "No programs to show yet",
      suggestion:
        "There are no published programs available right now. Please check back soon.",
    };
  }

  if (hasSearch && structuralCount === 0) {
    return {
      title: "No programs match your search",
      suggestion:
        "Try different or more general keywords, or clear the search to see every program.",
    };
  }

  if (!hasSearch && structuralCount > 0) {
    return {
      title: "No programs match your filters",
      suggestion:
        "Try removing a filter or choosing a broader option to see more programs.",
    };
  }

  return {
    title: "No programs match your search and filters",
    suggestion:
      "Try different keywords or remove a filter to broaden your results.",
  };
}
