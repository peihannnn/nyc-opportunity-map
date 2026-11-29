import { CATEGORIES, type Borough, type Category } from "@/lib/seed/types";
import { FIVE_BOROUGHS } from "@/lib/map/geo";

/**
 * Pure aggregation for the Comparison View.
 *
 * These helpers turn a list of PUBLIC entries into plain Borough × Category
 * counts. They are deliberately free of any database/React dependency so they
 * can be unit-tested in the `node` environment and reused by the server page.
 *
 * Transparency rules baked in here:
 *   - Every value is a plain COUNT of currently cataloged entries. Nothing is
 *     weighted, normalized, scored, ranked, or combined into an index
 *     (Requirement 3.5). The only derived numbers are row/column totals, which
 *     are themselves plain sums of the same counts.
 *   - The matrix ALWAYS spans all five boroughs and all five categories, so a
 *     borough or category with zero cataloged entries is shown as 0 rather than
 *     omitted (an omission could read as a ranking or a data-quality judgment).
 *   - Callers pass entries that have already been filtered to public rows by
 *     the query layer; these helpers never see hidden/retired rows.
 */

/** The categories axis, in display order (re-exported for the view/tests). */
export const COMPARISON_CATEGORIES: readonly Category[] = CATEGORIES;

/** The boroughs axis, in display order (the five real boroughs). */
export const COMPARISON_BOROUGHS: readonly Borough[] = FIVE_BOROUGHS;

/** The minimal entry shape the aggregation reads. */
export interface CountableEntry {
  borough: string;
  category: string;
}

export interface BoroughCategoryMatrix {
  /** Boroughs (rows), in display order. */
  boroughs: readonly Borough[];
  /** Categories (columns), in display order. */
  categories: readonly Category[];
  /** counts[borough][category] — a plain count, always present (>= 0). */
  counts: Record<Borough, Record<Category, number>>;
  /** Total cataloged entries per borough (row totals). */
  boroughTotals: Record<Borough, number>;
  /** Total cataloged entries per category (column totals). */
  categoryTotals: Record<Category, number>;
  /** Grand total of entries counted into the matrix. */
  total: number;
  /**
   * Count of entries NOT placed in the five-borough matrix because their
   * `borough` is outside the five boroughs (e.g. `Citywide`) or unrecognized.
   * Surfaced separately so these entries are neither dropped silently nor
   * mislabeled under a borough.
   */
  outsideFiveBoroughs: number;
}

/**
 * Build the Borough × Category count matrix from public entries.
 *
 * Entries whose borough is not one of the five boroughs (e.g. `Citywide`) are
 * counted into `outsideFiveBoroughs` rather than forced into a borough row.
 * Entries whose category is unrecognized are not counted into any category
 * cell (they still count toward nothing, keeping the matrix strictly factual).
 */
export function buildBoroughCategoryMatrix(
  entries: CountableEntry[],
): BoroughCategoryMatrix {
  const boroughs = COMPARISON_BOROUGHS;
  const categories = COMPARISON_CATEGORIES;

  const counts = {} as Record<Borough, Record<Category, number>>;
  const boroughTotals = {} as Record<Borough, number>;
  const categoryTotals = {} as Record<Category, number>;

  for (const borough of boroughs) {
    counts[borough] = {} as Record<Category, number>;
    boroughTotals[borough] = 0;
    for (const category of categories) {
      counts[borough][category] = 0;
    }
  }
  for (const category of categories) {
    categoryTotals[category] = 0;
  }

  const boroughSet = new Set<string>(boroughs);
  const categorySet = new Set<string>(categories);

  let total = 0;
  let outsideFiveBoroughs = 0;

  for (const entry of entries) {
    if (!boroughSet.has(entry.borough)) {
      outsideFiveBoroughs += 1;
      continue;
    }
    const borough = entry.borough as Borough;
    if (!categorySet.has(entry.category)) {
      // Known borough but unrecognized category: do not invent a column.
      continue;
    }
    const category = entry.category as Category;
    counts[borough][category] += 1;
    boroughTotals[borough] += 1;
    categoryTotals[category] += 1;
    total += 1;
  }

  return {
    boroughs,
    categories,
    counts,
    boroughTotals,
    categoryTotals,
    total,
    outsideFiveBoroughs,
  };
}
