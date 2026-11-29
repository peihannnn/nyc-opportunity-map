import { NextResponse } from "next/server";

import { toMapEntry, type MapEntry } from "@/lib/entries/map-entry";
import {
  parseFilters,
  type RawSearchParams,
} from "@/lib/entries/filter-options";
import { getEntries } from "@/lib/entries/server-queries";

/**
 * Public entries endpoint (`GET /api/entries`).
 *
 * Returns the public directory entries as JSON for the Map View. It runs the
 * SAME protected query layer the Directory pages use (`getEntries`), so the
 * non-negotiable visibility rule is enforced in one place: hidden and retired
 * entries are NEVER returned, under any filter combination (Property 7).
 *
 * The response is projected to `MapEntry`, which contains only raw individual
 * Entry fields and no computed/composite score, index, or ranking (Property
 * 10). Any per-borough count is derived on the client as a plain tally of
 * listed programs — never a density score.
 *
 * It accepts the same URL filter parameters as the Directory (`q`, `borough`,
 * `category`, `stage`, `cost`) so a user can carry Directory filters into the
 * map and back. This is a pure read; it performs no writes.
 */

// Always run server-side at request time (DB-backed, filter-dependent).
export const dynamic = "force-dynamic";

interface MapEntriesResponse {
  entries: MapEntry[];
}

/** Convert URLSearchParams to the record shape `parseFilters` expects. */
function toRawSearchParams(searchParams: URLSearchParams): RawSearchParams {
  const raw: RawSearchParams = {};
  for (const key of ["q", "borough", "category", "stage", "cost"]) {
    const value = searchParams.get(key);
    if (value !== null) {
      raw[key] = value;
    }
  }
  return raw;
}

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const filters = parseFilters(toRawSearchParams(searchParams));

  try {
    const entries = await getEntries(filters);
    const body: MapEntriesResponse = {
      entries: entries.map(toMapEntry),
    };
    // Public, read-only data; allow brief shared caching.
    return NextResponse.json(body, {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=60" },
    });
  } catch (error) {
    // Log server-side; never leak internals to the client.
    console.error("GET /api/entries failed:", error);
    return NextResponse.json(
      { error: "Failed to load entries." },
      { status: 500 },
    );
  }
}
