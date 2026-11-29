"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { FeatureCollection } from "geojson";

import {
  FIVE_BOROUGHS,
  countByBorough,
  splitByMappability,
  type MappableEntry,
} from "@/lib/map/geo";
import type { MapEntry } from "@/lib/entries/map-entry";

import { MapClient, DISCLAIMER_ID } from "./MapClient";

/**
 * Map View shell (Client Component).
 *
 * Owns everything that does NOT require Leaflet in the browser: fetching the
 * public entries from `/api/entries` (carrying the current URL filters),
 * loading the borough GeoJSON, the loading/empty/error states, the
 * always-visible coverage disclaimer, the accessible borough-count table, and
 * the list fallback for entries that have no plottable coordinates.
 *
 * The actual Leaflet map (`MapClient`) is rendered as a child; this component
 * is itself loaded by `app/map/page.tsx` via `next/dynamic({ ssr: false })`,
 * so no Leaflet code runs on the server.
 */

type LoadState = "loading" | "ready" | "error";

export function MapView() {
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const [state, setState] = useState<LoadState>("loading");
  const [entries, setEntries] = useState<MapEntry[]>([]);
  const [geoJson, setGeoJson] = useState<FeatureCollection | null>(null);

  // Refetch whenever the URL filters change.
  useEffect(() => {
    let cancelled = false;
    setState("loading");

    const entriesUrl = queryString
      ? `/api/entries?${queryString}`
      : "/api/entries";

    Promise.all([
      fetch(entriesUrl).then((r) => {
        if (!r.ok) throw new Error(`entries ${r.status}`);
        return r.json() as Promise<{ entries: MapEntry[] }>;
      }),
      // Load the borough polygons once; the browser caches it across refetches.
      fetch("/borough-boundaries.geojson").then((r) => {
        if (!r.ok) throw new Error(`geojson ${r.status}`);
        return r.json() as Promise<FeatureCollection>;
      }),
    ])
      .then(([entriesBody, geo]) => {
        if (cancelled) return;
        setEntries(entriesBody.entries);
        setGeoJson(geo);
        setState("ready");
      })
      .catch(() => {
        if (!cancelled) setState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [queryString]);

  const mappable: MappableEntry[] = useMemo(
    () =>
      entries.map((e) => ({
        id: e.id,
        programName: e.programName,
        organizationName: e.organizationName,
        category: e.category,
        borough: e.borough,
        neighborhood: e.neighborhood,
        latitude: e.latitude,
        longitude: e.longitude,
      })),
    [entries],
  );

  const { located, unlocated } = useMemo(
    () => splitByMappability(mappable),
    [mappable],
  );
  const boroughCounts = useMemo(() => countByBorough(mappable), [mappable]);

  const directoryHref = queryString
    ? `/directory?${queryString}`
    : "/directory";
  const compareHref = queryString
    ? `/comparison?${queryString}`
    : "/comparison";

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          Map view
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-gray-600 sm:text-base">
          Opportunity programs across the five New York City boroughs. Use the
          map to explore by area, or switch back to the full directory.
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Link
            href={directoryHref}
            className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            {queryString
              ? "Back to the directory (keeps your filters)"
              : "Browse the full directory"}
          </Link>
          <Link
            href={compareHref}
            className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Compare boroughs
          </Link>
        </p>
      </header>

      {/* Always-visible coverage disclaimer (Requirement 2.3). Referenced by
          the map's aria-describedby. Never behind a toggle. */}
      <p
        id={DISCLAIMER_ID}
        role="note"
        className="mb-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
      >
        Fewer mapped resources does not indicate fewer actual opportunities.
        Coverage reflects the programs we have cataloged from available public
        data, not the true number of opportunities in any area.
      </p>

      {state === "loading" ? (
        <div
          role="status"
          className="flex h-[60vh] min-h-[360px] w-full items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-600"
        >
          Loading map&hellip;
        </div>
      ) : null}

      {state === "error" ? (
        <div
          role="alert"
          className="flex h-[60vh] min-h-[360px] w-full flex-col items-center justify-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-6 text-center"
        >
          <p className="font-semibold text-gray-900">
            Something went wrong loading the map
          </p>
          <p className="text-sm text-gray-600">
            You can still browse every program in the directory.
          </p>
          <Link
            href={directoryHref}
            className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Go to the directory
          </Link>
        </div>
      ) : null}

      {state === "ready" && geoJson !== null ? (
        <>
          {entries.length === 0 ? (
            <div
              role="status"
              className="flex h-[60vh] min-h-[360px] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50 p-6 text-center"
            >
              <p className="font-semibold text-gray-900">
                No programs match your filters
              </p>
              <p className="text-sm text-gray-600">
                Try broadening your filters in the{" "}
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
            <MapClient
              located={located}
              boroughCounts={boroughCounts}
              boroughGeoJson={geoJson}
            />
          )}

          {/* Accessible, keyboard-navigable alternative to the visual map. */}
          <section aria-labelledby="borough-counts-heading" className="mt-8">
            <h2
              id="borough-counts-heading"
              className="text-lg font-semibold text-gray-900"
            >
              Programs by borough
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              A text alternative to the map. These are plain counts of listed
              programs, not a score or ranking.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">
                  Number of listed programs in each New York City borough.
                </caption>
                <thead>
                  <tr className="border-b border-gray-300">
                    <th
                      scope="col"
                      className="py-2 pr-4 font-semibold text-gray-900"
                    >
                      Borough
                    </th>
                    <th
                      scope="col"
                      className="py-2 font-semibold text-gray-900"
                    >
                      Listed programs
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {FIVE_BOROUGHS.map((borough) => (
                    <tr key={borough} className="border-b border-gray-200">
                      <th
                        scope="row"
                        className="py-2 pr-4 font-normal text-gray-900"
                      >
                        {borough}
                      </th>
                      <td className="py-2 tabular-nums">
                        {boroughCounts[borough] ?? 0}
                      </td>
                    </tr>
                  ))}
                  {boroughCounts.Citywide ? (
                    <tr className="border-b border-gray-200">
                      <th
                        scope="row"
                        className="py-2 pr-4 font-normal text-gray-900"
                      >
                        Citywide
                      </th>
                      <td className="py-2 tabular-nums">
                        {boroughCounts.Citywide}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>

          {/* Honest handling of entries without plottable coordinates: they are
              listed, not placed at a fabricated point (Requirement 2.6). */}
          {unlocated.length > 0 ? (
            <section aria-labelledby="unmapped-heading" className="mt-8">
              <h2
                id="unmapped-heading"
                className="text-lg font-semibold text-gray-900"
              >
                Programs without a precise map location
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                These {unlocated.length} program
                {unlocated.length === 1 ? "" : "s"} serve an area or do not have
                a specific point location, so they are listed here rather than
                pinned on the map.
              </p>
              <ul className="mt-3 divide-y divide-gray-200 rounded-lg border border-gray-200">
                {unlocated.map((entry) => (
                  <li key={entry.id} className="p-3">
                    <Link
                      href={`/directory/${entry.id}`}
                      className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    >
                      {entry.programName}
                    </Link>
                    <p className="text-sm text-gray-600">
                      {entry.organizationName} &middot; {entry.category}{" "}
                      &middot;{" "}
                      {entry.neighborhood
                        ? `${entry.neighborhood}, ${entry.borough}`
                        : entry.borough}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}
    </main>
  );
}
