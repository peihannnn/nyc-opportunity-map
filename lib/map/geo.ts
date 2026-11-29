import type { Borough } from "@/lib/seed/types";

/**
 * Pure geographic helpers for the Map View.
 *
 * These are deliberately free of any React/Leaflet or database dependency so
 * they can be unit-tested in the `node` environment and reused by both the
 * client map and the server.
 *
 * A marker is ONLY ever placed from an entry's real stored `latitude`/
 * `longitude`. The map never invents or approximates a coordinate: an entry
 * without valid coordinates is reported as unmappable and surfaced through the
 * accessible list fallback instead, so no program is ever shown at a fabricated
 * or borough-approximate point.
 */

/** A latitude/longitude pair. */
export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Center and default zoom for the whole five-borough view. This positions the
 * initial viewport only; it is never used to place an entry marker.
 */
export const NYC_CENTER: LatLng = { lat: 40.7128, lng: -74.006 };
export const NYC_DEFAULT_ZOOM = 10;

/**
 * The minimal shape the map helpers need from an entry. Accepting this narrow
 * shape (rather than the full `Entry`) keeps the helpers testable with tiny
 * fixtures and documents exactly which fields drive map placement.
 */
export interface MappableEntry {
  id: string;
  programName: string;
  organizationName: string;
  category: string;
  borough: string;
  neighborhood: string | null;
  latitude: number | null;
  longitude: number | null;
}

/** An entry that has a valid point coordinate, with lat/lng narrowed to numbers. */
export interface LocatedEntry extends MappableEntry {
  latitude: number;
  longitude: number;
}

/**
 * True when both coordinates are finite numbers inside the plausible WGS84
 * range. A `null`, `NaN`, or out-of-range coordinate is treated as "no point",
 * so a bad value can never place a marker at (0, 0) or off the globe.
 */
export function hasValidCoordinates(
  entry: MappableEntry,
): entry is LocatedEntry {
  const { latitude, longitude } = entry;
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180 &&
    // Reject the exact null-island origin, a common "missing data" sentinel.
    !(latitude === 0 && longitude === 0)
  );
}

/**
 * Partition entries into those that can be placed as map points and those that
 * cannot (no/invalid coordinates). The unmappable set is shown in the list
 * fallback so those entries are never hidden or placed at a fabricated point.
 */
export function splitByMappability(entries: MappableEntry[]): {
  located: LocatedEntry[];
  unlocated: MappableEntry[];
} {
  const located: LocatedEntry[] = [];
  const unlocated: MappableEntry[] = [];
  for (const entry of entries) {
    if (hasValidCoordinates(entry)) {
      located.push(entry);
    } else {
      unlocated.push(entry);
    }
  }
  return { located, unlocated };
}

/** The five real boroughs, in display order (excludes the `Citywide` value). */
export const FIVE_BOROUGHS: readonly Borough[] = [
  "Manhattan",
  "Brooklyn",
  "Queens",
  "Bronx",
  "Staten Island",
];

/**
 * True when `value` is one of the five real boroughs (not `Citywide` or an
 * unknown string). Used to validate a borough selection coming from the URL or
 * a clicked map polygon before it is applied as a filter.
 */
export function isFiveBorough(
  value: string | null | undefined,
): value is Borough {
  return (
    typeof value === "string" &&
    (FIVE_BOROUGHS as readonly string[]).includes(value)
  );
}

/**
 * Filter entries to a single borough.
 *
 * A `null`/`undefined` selection means "no borough filter" and returns the list
 * unchanged. This is the pure core of the Map View's borough selection: the
 * same rule the server applies via `/api/entries?borough=...`, expressed here
 * so it can be unit-tested and reused client-side. It performs an exact-string
 * borough match and never widens (e.g. a `Citywide` entry is NOT included in a
 * specific borough's selection).
 */
export function filterEntriesByBorough<T extends { borough: string }>(
  entries: T[],
  borough: string | null | undefined,
): T[] {
  if (borough === null || borough === undefined) {
    return entries;
  }
  return entries.filter((entry) => entry.borough === borough);
}

/**
 * Count entries per borough.
 *
 * This is a plain COUNT of listed entries — never weighted, scored, or combined
 * with any other value (Requirement 2.5). `Citywide` entries are counted under
 * a `Citywide` key so they are not silently dropped; callers decide how to
 * present them. The returned map always includes every one of the five
 * boroughs with at least 0, so a borough with no entries still appears.
 */
export function countByBorough(
  entries: MappableEntry[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const borough of FIVE_BOROUGHS) {
    counts[borough] = 0;
  }
  for (const entry of entries) {
    counts[entry.borough] = (counts[entry.borough] ?? 0) + 1;
  }
  return counts;
}
