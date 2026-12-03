"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import "./living-nyc.css";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Map as MapLibreMap, GeoJSONSource } from "maplibre-gl";
import { demoSignals, type DemoSignal } from "./fixtures";

const boroughs = [
  "All NYC",
  "Manhattan",
  "Brooklyn",
  "Queens",
  "Bronx",
  "Staten Island",
] as const;
type Borough = (typeof boroughs)[number];

export default function LivingNycExperience() {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapAttempt, setMapAttempt] = useState(0);
  const [selected, setSelected] = useState<DemoSignal>(demoSignals[0]);
  const [borough, setBorough] = useState<Borough>("All NYC");
  const [kind, setKind] = useState("All signals");
  const [pulseOpen, setPulseOpen] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const visible = useMemo(
    () =>
      demoSignals.filter(
        (item) =>
          (borough === "All NYC" || item.borough === borough) &&
          (kind === "All signals" || item.kind === kind),
      ),
    [borough, kind],
  );

  useEffect(() => {
    let disposed = false;
    let map: MapLibreMap | null = null;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    setMapReady(false);
    setMapError(null);
    void import("maplibre-gl")
      .then(({ Map, NavigationControl, setWorkerUrl, getVersion }) => {
        if (!mapEl.current || disposed)
          throw new Error("Map container is unavailable.");
        if (
          mapEl.current.clientWidth === 0 ||
          mapEl.current.clientHeight === 0
        ) {
          throw new Error("Map container has no visible dimensions.");
        }
        setWorkerUrl(
          `/maplibre-gl/maplibre-gl-worker.mjs?v=${encodeURIComponent(getVersion())}`,
        );
        map = new Map({
          container: mapEl.current,
          style: "https://tiles.openfreemap.org/styles/dark",
          // Keep the selected demo signal visible and meet building tile minzoom.
          center: demoSignals[0].coordinates,
          zoom: 13.1,
          pitch: 62,
          bearing: -14,
          maxPitch: 72,
          attributionControl: false,
          cooperativeGestures: true,
        });
        mapRef.current = map;
        timeout = setTimeout(() => {
          if (!disposed && !mapReady) {
            setMapError(
              "The city map is taking too long to load. Check your connection and retry.",
            );
          }
        }, 15000);
        map.on("error", (event) => {
          console.error("Living NYC MapLibre error:", event.error);
          if (!disposed && !map?.isStyleLoaded()) {
            setMapError(
              event.error?.message || "The map style could not be loaded.",
            );
          }
        });
        map.addControl(
          new NavigationControl({ visualizePitch: true }),
          "bottom-right",
        );
        map.on("load", () => {
          if (!map || disposed) return;
          clearTimeout(timeout);
          setMapReady(true);
          setMapError(null);
          // Keep the map usable even if optional editorial layers fail.
          try {
            const styleLayers = map.getStyle().layers ?? [];
            tuneEditorialStyle(map, styleLayers);
            const labelLayer = styleLayers.find(
              (layer) => layer.type === "symbol",
            )?.id;
            const buildingLayerId = "demo-city-buildings-3d";
            if (
              map.getSource("openmaptiles") &&
              !map.getLayer(buildingLayerId)
            ) {
              map.addLayer(
                {
                  id: buildingLayerId,
                  source: "openmaptiles",
                  "source-layer": "building",
                  type: "fill-extrusion",
                  minzoom: 12,
                  paint: {
                    "fill-extrusion-color": [
                      "interpolate",
                      ["linear"],
                      ["get", "render_height"],
                      0,
                      "#77828a",
                      18,
                      "#b0aa9e",
                      90,
                      "#d0c7b8",
                      300,
                      "#e0d7c9",
                    ],
                    "fill-extrusion-height": [
                      "coalesce",
                      ["get", "render_height"],
                      12,
                    ],
                    "fill-extrusion-base": [
                      "coalesce",
                      ["get", "render_min_height"],
                      0,
                    ],
                    "fill-extrusion-opacity": 0.96,
                    "fill-extrusion-vertical-gradient": true,
                  },
                },
                labelLayer,
              );
            }
            map.addSource("demo-signals", {
              type: "geojson",
              data: featureCollection(visible),
            });
            map.addLayer({
              id: "demo-signal-halo",
              source: "demo-signals",
              type: "circle",
              paint: {
                "circle-radius": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  8,
                  8,
                  14,
                  13,
                ],
                "circle-color": [
                  "match",
                  ["get", "signal"],
                  "Closing soon",
                  "#f5bd5d",
                  "Recently updated",
                  "#77c6b3",
                  "#ee775e",
                ],
                "circle-opacity": 0.16,
                "circle-blur": 0.45,
              },
            });
            map.addLayer({
              id: "demo-signal-dot",
              source: "demo-signals",
              type: "circle",
              paint: {
                "circle-radius": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  8,
                  4,
                  14,
                  6,
                ],
                "circle-color": [
                  "match",
                  ["get", "signal"],
                  "Closing soon",
                  "#f5bd5d",
                  "Recently updated",
                  "#77c6b3",
                  "#ee775e",
                ],
                "circle-stroke-color": "#f3efe5",
                "circle-stroke-width": 1.5,
              },
            });
            map.addLayer({
              id: "demo-signal-selection-ring",
              source: "demo-signals",
              type: "circle",
              filter: ["==", ["get", "id"], selected.id],
              paint: {
                "circle-radius": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  8,
                  8,
                  14,
                  12,
                ],
                "circle-color": "rgba(0,0,0,0)",
                "circle-stroke-color": "#f3efe5",
                "circle-stroke-width": 1.25,
                "circle-stroke-opacity": 0.86,
              },
            });
            map.addLayer({
              id: "demo-signal-label",
              source: "demo-signals",
              type: "symbol",
              filter: ["==", ["get", "id"], selected.id],
              layout: {
                "text-field": ["get", "title"],
                "text-font": ["Noto Sans Regular"],
                "text-size": 11,
                "text-offset": [0, 1.65],
                "text-anchor": "top",
                "text-max-width": 16,
                "text-allow-overlap": true,
              },
              paint: {
                "text-color": "#27333a",
                "text-halo-color": "#f3efe5",
                "text-halo-width": 1.6,
                "text-halo-blur": 0.4,
              },
            });
            map.on("click", "demo-signal-dot", (event) => {
              const id = event.features?.[0]?.properties?.id;
              const match = demoSignals.find((item) => item.id === id);
              if (match) focusSignal(match, map);
            });
            map.on("mouseenter", "demo-signal-dot", () => {
              map!.getCanvas().style.cursor = "pointer";
            });
            map.on("mouseleave", "demo-signal-dot", () => {
              map!.getCanvas().style.cursor = "";
            });
          } catch (error) {
            console.error("Living NYC optional layers failed:", error);
          }
        });
      })
      .catch((error: unknown) => {
        console.error("Living NYC map initialization failed:", error);
        setMapError(
          error instanceof Error ? error.message : "Map initialization failed.",
        );
      });
    return () => {
      disposed = true;
      if (timeout) clearTimeout(timeout);
      map?.remove();
      mapRef.current = null;
    };
    // Initial map creation intentionally uses only the initial signal set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapAttempt]);

  useEffect(() => {
    const source = mapRef.current?.getSource("demo-signals") as
      GeoJSONSource | undefined;
    source?.setData(featureCollection(visible));
    if (mapRef.current && borough !== "All NYC") {
      const location = demoSignals.find((item) => item.borough === borough);
      if (location)
        mapRef.current.flyTo({
          center: location.coordinates,
          zoom: 12.7,
          pitch: 61,
          bearing: -14,
          duration: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? 0
            : 1500,
        });
    } else if (mapRef.current && borough === "All NYC") {
      mapRef.current.flyTo({
        center: demoSignals[0].coordinates,
        zoom: 13.1,
        pitch: 61,
        bearing: -14,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : 1100,
      });
    }
  }, [visible, borough]);

  useEffect(() => {
    if (
      visible.length > 0 &&
      !visible.some((item) => item.id === selected.id)
    ) {
      focusSignal(visible[0]);
    }
  }, [visible, selected.id]);

  function focusSignal(
    item: DemoSignal,
    targetMap: MapLibreMap | null = mapRef.current,
  ) {
    setSelected(item);
    if (targetMap?.getLayer("demo-signal-selection-ring")) {
      targetMap.setFilter("demo-signal-selection-ring", [
        "==",
        ["get", "id"],
        item.id,
      ]);
    }
    if (targetMap?.getLayer("demo-signal-label")) {
      targetMap.setFilter("demo-signal-label", ["==", ["get", "id"], item.id]);
    }
    targetMap?.flyTo({
      center: item.coordinates,
      zoom: 14.1,
      pitch: 64,
      bearing: -14,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 1100,
    });
  }

  return (
    <main className="living-nyc">
      <div
        ref={mapEl}
        className="living-map"
        aria-label="Interactive map of New York City with synthetic opportunity markers"
      />
      <div className="map-grain" aria-hidden="true" />
      <header className="living-topbar">
        <Link
          className="living-brand"
          href="/"
          aria-label="Opportunity Map home"
        >
          <span>OM</span>
          <i>FIELD NOTES / NYC</i>
        </Link>
        <div className="living-top-title">
          <span>NEW YORK CITY</span>
          <strong>Opportunity, in motion.</strong>
        </div>
        <span className="demo-stamp">DEMO DATA · FICTIONAL</span>
      </header>

      <nav className="borough-nav" aria-label="Explore boroughs">
        {boroughs.map((item) => (
          <button
            key={item}
            onClick={() => setBorough(item)}
            aria-pressed={borough === item}
          >
            {item}
          </button>
        ))}
      </nav>

      <section className="pulse-rail" aria-label="Opportunity Pulse demo">
        <div className="rail-heading">
          <span className="rail-mark" aria-hidden="true" />
          <div>
            <span>THE PULSE</span>
            <small>Illustrative signals · not live</small>
          </div>
          <button
            aria-expanded={pulseOpen}
            aria-label={pulseOpen ? "Collapse pulse" : "Expand pulse"}
            onClick={() => setPulseOpen(!pulseOpen)}
          >
            {pulseOpen ? "−" : "+"}
          </button>
        </div>
        {pulseOpen && (
          <div className="rail-items">
            {demoSignals.slice(0, 3).map((item) => (
              <button
                key={item.id}
                className={`rail-item ${selected.id === item.id ? "is-current" : ""}`}
                onClick={() => focusSignal(item)}
              >
                <span>{item.signal}</span>
                <strong>{item.title}</strong>
                <small>{item.neighborhood} · Synthetic</small>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="map-caption" aria-label="Map controls">
        <div className="caption-number">
          01 <span>/ 05 BOROUGHS</span>
        </div>
        <h1>
          Find your
          <br />
          <em>next place.</em>
        </h1>
        <p>A living city atlas for work and learning.</p>
        <label className="signal-filter">
          SHOW{" "}
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option>All signals</option>
            <option>Paid work</option>
            <option>Free training</option>
          </select>
        </label>
        <div className="caption-footer">
          <span>
            {visible.length.toString().padStart(2, "0")} SIGNALS IN VIEW
          </span>
          <span>
            {mapReady
              ? "CITY MAP READY"
              : mapError
                ? "MAP UNAVAILABLE"
                : "LOADING CITY"}
          </span>
        </div>
        {mapError && (
          <div className="map-error" role="alert">
            <span>{mapError}</span>
            <button onClick={() => setMapAttempt((attempt) => attempt + 1)}>
              Retry map
            </button>
          </div>
        )}
      </section>

      <section className="signal-detail" aria-live="polite">
        <div className="detail-index">
          <span>{selected.signal}</span>
          <button
            onClick={() => focusSignal(visible[0] ?? demoSignals[0])}
            aria-label="Reset selected signal"
          >
            ↗
          </button>
        </div>
        <span className="detail-place">
          {selected.borough.toUpperCase()} /{" "}
          {selected.neighborhood.toUpperCase()}
        </span>
        <h2>{selected.title}</h2>
        <p>{selected.detail}</p>
        <div className="detail-kind">
          {selected.kind}
          <span>·</span> Fictional demo record
        </div>
      </section>

      <section className="signal-list" aria-label="Visible synthetic signals">
        <div className="list-head">
          <span>IN THIS VIEW</span>
          <span>{visible.length} PLACES</span>
        </div>
        {visible.map((item, index) => (
          <button
            key={item.id}
            className={selected.id === item.id ? "selected" : ""}
            onClick={() => focusSignal(item)}
          >
            <span className="list-index">0{index + 1}</span>
            <span>
              <strong>{item.title}</strong>
              <small>
                {item.neighborhood} · {item.borough}
              </small>
            </span>
            <span className="list-arrow">↗</span>
          </button>
        ))}
        {visible.length === 0 && (
          <p className="no-signals">No demo signals in this filter.</p>
        )}
      </section>

      <div className="demo-warning" role="note">
        All opportunities and map markers are fictional. Coordinates are
        illustrative, not service locations.
      </div>
      <div className="map-credit">
        Map data © OpenStreetMap contributors · Tiles/style © OpenFreeMap ·{" "}
        <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
          About map data
        </a>
      </div>
    </main>
  );
}

function featureCollection(signals: DemoSignal[]) {
  return {
    type: "FeatureCollection" as const,
    features: signals.map((item) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: item.coordinates },
      properties: {
        id: item.id,
        signal: item.signal,
        kind: item.kind,
        title: item.title,
      },
    })),
  };
}

function tuneEditorialStyle(
  map: MapLibreMap,
  layers: NonNullable<ReturnType<MapLibreMap["getStyle"]>["layers"]>,
) {
  const paint: Record<string, Record<string, unknown>> = {
    background: { "background-color": "#b8b5ac" },
    water: { "fill-color": "#607782" },
    landuse_residential: { "fill-color": "#c5c0b5", "fill-opacity": 0.72 },
    landuse_park: { "fill-color": "#9aa18f", "fill-opacity": 0.92 },
    landcover_wood: { "fill-color": "#87917f", "fill-opacity": 0.8 },
    waterway: { "line-color": "#788b91" },
    building: {
      "fill-color": "#aaa69d",
      "fill-outline-color": "#989a98",
    },
    highway_path: { "line-color": "#b1aa9d", "line-opacity": 0.7 },
    highway_minor: { "line-color": "#e2ddd2", "line-opacity": 0.96 },
    highway_major_casing: { "line-color": "#9b9a94", "line-opacity": 0.8 },
    highway_major_inner: { "line-color": "#e9e3d8" },
    highway_motorway_casing: { "line-color": "#858c8d" },
    highway_motorway_inner: { "line-color": "#d2c9ba" },
    highway_motorway_subtle: { "line-color": "#a5a298" },
    railway: { "line-color": "#858b8b", "line-width": 1.5 },
    railway_minor: { "line-color": "#a2a49d", "line-width": 1.1 },
    water_name: { "text-color": "#dce1df", "text-halo-color": "#607782" },
    place_city_large: {
      "text-color": "#354148",
      "text-halo-color": "#d3cfc4",
      "text-halo-width": 1.6,
    },
    place_city: {
      "text-color": "#465057",
      "text-halo-color": "#d3cfc4",
      "text-halo-width": 1.5,
    },
    place_town: {
      "text-color": "#596168",
      "text-halo-color": "#d3cfc4",
      "text-halo-width": 1.4,
    },
    place_suburb: {
      "text-color": "#5b6265",
      "text-halo-color": "#d3cfc4",
      "text-halo-width": 1.3,
    },
  };
  const quietLayers = new Set([
    "road_oneway",
    "road_oneway_opposite",
    "highway_name_other",
    "highway_name_motorway",
    "place_other",
    "place_village",
    "place_state",
    "place_country_other",
    "place_country_minor",
    "place_country_major",
  ]);
  for (const layer of layers) {
    if (quietLayers.has(layer.id)) {
      map.setLayoutProperty(layer.id, "visibility", "none");
    }
    for (const [property, value] of Object.entries(paint[layer.id] ?? {})) {
      try {
        map.setPaintProperty(layer.id, property as never, value as never);
      } catch {
        // A style-version property mismatch must not prevent the base map.
      }
    }
  }
}
