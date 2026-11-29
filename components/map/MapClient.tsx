"use client";

import { useMemo } from "react";
import Link from "next/link";
import type {
  Feature,
  FeatureCollection,
  Geometry,
  GeoJsonProperties,
} from "geojson";
import type { Layer, PathOptions } from "leaflet";
import {
  CircleMarker,
  GeoJSON,
  MapContainer,
  Popup,
  TileLayer,
  Tooltip,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

import { NYC_CENTER, NYC_DEFAULT_ZOOM, type LocatedEntry } from "@/lib/map/geo";

/**
 * The visual Leaflet map (Client Component).
 *
 * Rendered only in the browser (its parent imports it via `next/dynamic` with
 * `ssr: false`) because Leaflet touches `window` on import. It shows:
 *   - OpenStreetMap tiles (no API key),
 *   - the five NYC borough outlines as a GeoJSON layer drawn with ONE neutral
 *     style for every borough — deliberately NOT shaded by entry count, so the
 *     map makes no resource-density, ranking, or composite-score claim. Each
 *     borough's plain count is available as a factual tooltip label and in the
 *     accessible table in the parent, and
 *   - a circle marker per located entry (placed only from real stored
 *     coordinates), each with an `aria-label` and a popup summary linking to
 *     the entry's detail page.
 *
 * The coverage disclaimer lives in the parent (`MapView`) as always-visible
 * text; the map region references it via `aria-describedby`.
 */

const DISCLAIMER_ID = "map-coverage-disclaimer";

/**
 * Single neutral style applied to every borough outline. Using one style for
 * all boroughs (rather than a count-based gradient) keeps the map from
 * implying that one borough is "denser," higher-ranked, or scored.
 */
const BOROUGH_STYLE: PathOptions = {
  color: "#1e3a8a", // blue-900 outline
  weight: 1,
  fillColor: "#dbeafe", // blue-100 — a flat, non-ranked fill
  fillOpacity: 0.25,
};

export interface MapClientProps {
  located: LocatedEntry[];
  /** Plain borough counts, shown as factual tooltip labels only. */
  boroughCounts: Record<string, number>;
  boroughGeoJson: FeatureCollection;
}

export function MapClient({
  located,
  boroughCounts,
  boroughGeoJson,
}: MapClientProps) {
  const onEachBorough = useMemo(() => {
    return (feature: Feature<Geometry, GeoJsonProperties>, layer: Layer) => {
      const name = (feature.properties?.name as string | undefined) ?? "";
      const count = boroughCounts[name] ?? 0;
      // A factual count label on hover; the fill color encodes nothing, so no
      // information is lost for color-blind or keyboard-table users (WCAG).
      const noun = count === 1 ? "program" : "programs";
      layer.bindTooltip(`${name}: ${count} listed ${noun}`, {
        sticky: true,
        direction: "center",
      });
    };
  }, [boroughCounts]);

  return (
    <MapContainer
      center={[NYC_CENTER.lat, NYC_CENTER.lng]}
      zoom={NYC_DEFAULT_ZOOM}
      scrollWheelZoom={false}
      className="h-[60vh] min-h-[360px] w-full rounded-lg"
      // Describe the whole map region by the always-visible disclaimer.
      aria-describedby={DISCLAIMER_ID}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <GeoJSON
        data={boroughGeoJson}
        style={BOROUGH_STYLE}
        onEachFeature={onEachBorough}
      />

      {located.map((entry) => (
        <CircleMarker
          key={entry.id}
          center={[entry.latitude, entry.longitude]}
          radius={7}
          pathOptions={{
            color: "#1e3a8a",
            weight: 1,
            fillColor: "#2563eb",
            fillOpacity: 0.9,
          }}
          // Keyboard focusable with a descriptive accessible name.
          // (react-leaflet forwards unknown props to the DOM marker.)
          aria-label={`${entry.programName}, ${entry.category} in ${entry.borough}`}
        >
          <Tooltip>{entry.programName}</Tooltip>
          <Popup>
            <div className="max-w-xs">
              <p className="text-sm font-semibold text-gray-900">
                {entry.programName}
              </p>
              <p className="text-xs text-gray-600">{entry.organizationName}</p>
              <p className="mt-1 text-xs text-gray-700">
                {entry.category} &middot; {entry.borough}
              </p>
              <Link
                href={`/directory/${entry.id}`}
                className="mt-2 inline-block text-sm font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900"
              >
                View program details
              </Link>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}

export { DISCLAIMER_ID };
