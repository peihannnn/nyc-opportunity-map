import {
  BOROUGHS,
  CATEGORIES,
  COSTS,
  STAGES,
  type Borough,
  type Category,
  type Cost,
  type Stage,
} from "../seed/types";
import type { EntryFilters } from "./queries";

/**
 * Shared filter-option lists and URL-param parsing for the directory UI.
 *
 * The directory is stateless: every filter lives in the URL query string
 * (`q`, `borough`, `category`, `stage`, `cost`). This module is the single
 * source of truth for:
 *   - which values each dropdown offers (reused by the Server Component and the
 *     Client `FilterBar` so they can never drift apart), and
 *   - how a raw `searchParams` object is parsed into a validated `EntryFilters`.
 *
 * It imports only the literal-union value lists from `lib/seed/types`, so it is
 * free of any runtime database dependency and safe to import from both Server
 * and Client Components.
 */

/** The URL query-parameter keys the directory understands. */
export const FILTER_PARAM_KEYS = [
  "q",
  "borough",
  "category",
  "stage",
  "cost",
] as const;

export type FilterParamKey = (typeof FILTER_PARAM_KEYS)[number];

/**
 * Cost values offered in the directory filter UI.
 *
 * Requirement 1.4 lists Free and Low-Cost as the user-facing cost filters, so
 * "Paid" is intentionally excluded from the dropdown even though it is a valid
 * stored `Cost`. A URL that nonetheless carries `cost=Paid` is still honored by
 * the parser below (it is a real stored value); it simply has no dropdown
 * option.
 */
export const COST_FILTER_OPTIONS: readonly Cost[] = ["Free", "Low-Cost"];

/** Option lists for each dropdown, in display order. */
export const BOROUGH_OPTIONS: readonly Borough[] = BOROUGHS;
export const CATEGORY_OPTIONS: readonly Category[] = CATEGORIES;
export const STAGE_OPTIONS: readonly Stage[] = STAGES;

/**
 * Next.js 15 passes `searchParams` as a map whose values are
 * `string | string[] | undefined` (a key repeated in the URL yields an array).
 * The directory treats each filter as single-valued, so for an array we take
 * the first element.
 */
export type RawSearchParams = Record<string, string | string[] | undefined>;

/** Collapse a raw search-param value to a single trimmed string, or undefined. */
function singleValue(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Narrow a raw string to a member of `allowed`, or `undefined` if it is not. */
function asMember<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
): T | undefined {
  if (value === undefined) {
    return undefined;
  }
  return (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined;
}

/**
 * Parse raw Next.js `searchParams` into a validated `EntryFilters`.
 *
 * Unknown or malformed values are dropped rather than passed through, so a
 * hand-edited URL such as `?borough=Atlantis` simply applies no borough filter
 * instead of producing an empty, confusing result set. The free-text `q` is
 * kept as-is (after trimming); the query layer normalizes and escapes it.
 *
 * `cost` is validated against the full `COSTS` list (not just the dropdown
 * options) so a deep link to `cost=Paid` still filters correctly.
 */
export function parseFilters(params: RawSearchParams): EntryFilters {
  const filters: EntryFilters = {};

  const q = singleValue(params.q);
  if (q !== undefined) {
    filters.q = q;
  }

  const borough = asMember(singleValue(params.borough), BOROUGHS);
  if (borough !== undefined) {
    filters.borough = borough;
  }

  const category = asMember(singleValue(params.category), CATEGORIES);
  if (category !== undefined) {
    filters.category = category;
  }

  const stage = asMember(singleValue(params.stage), STAGES);
  if (stage !== undefined) {
    filters.stage = stage;
  }

  const cost = asMember(singleValue(params.cost), COSTS);
  if (cost !== undefined) {
    filters.cost = cost;
  }

  return filters;
}

/** True when no filter and no search term is active. */
export function hasActiveFilters(filters: EntryFilters): boolean {
  return (
    filters.q !== undefined ||
    filters.borough !== undefined ||
    filters.category !== undefined ||
    filters.stage !== undefined ||
    filters.cost !== undefined
  );
}

/** Count how many filter dimensions are currently active. */
export function activeFilterCount(filters: EntryFilters): number {
  return FILTER_PARAM_KEYS.reduce(
    (n, key) => (filters[key] !== undefined ? n + 1 : n),
    0,
  );
}
