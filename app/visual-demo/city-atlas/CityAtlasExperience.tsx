"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import "../living-nyc/living-nyc.css";
import "./city-atlas.css";

import Link from "next/link";
import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FeatureCollection, Point } from "geojson";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { buildAtlasDemoEvents } from "./fixtures";
import { CITY_CONFIGURATIONS, CITY_BY_ID } from "./cities";
import { ATLAS_LAYER_CONTRACTS } from "./layers";
import {
  buildAtlasConnections,
  buildColumnCollection,
  buildFlowCollection,
  buildNetworkNodeCollection,
} from "./visual-layers";
import {
  buildDailyActivity,
  dateKeyInZone,
  filterEventsForDate,
  filterEventsForPulse,
  getIndustryDistribution,
  getUniqueOrganizerCount,
} from "./pulse";
import {
  INDUSTRIES,
  type ActivityMode,
  type ActivityWindowDays,
  type AtlasEvent,
  type CityId,
  type Industry,
} from "./types";

const WINDOWS: ActivityWindowDays[] = [7, 30, 90];
const NATIONAL_VIEW: [number, number] = [-98.5, 39.5];
const MAP_STYLE = "https://tiles.openfreemap.org/styles/dark";
const INDUSTRY_COLORS: Record<Industry, string> = {
  AI: "#78a99e",
  Technology: "#7299bd",
  Finance: "#d2a766",
  Startups: "#c77f79",
};
const FLOW_TYPE_COLORS = {
  "shared-organizer": "#78a99e",
  "conference-series": "#a7a4c6",
  "cross-city-program": "#d2a766",
  "temporal-transition": "#7299bd",
} as const;

export default function CityAtlasExperience() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const visibleEventsRef = useRef<AtlasEvent[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [industry, setIndustry] = useState<Industry | "All industries">(
    "All industries",
  );
  const [windowDays, setWindowDays] = useState<ActivityWindowDays>(30);
  const [mode, setMode] = useState<ActivityMode>("heatmap");
  const [selectedCity, setSelectedCity] = useState<CityId>("nyc");
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showComparison, setShowComparison] = useState(false);
  const [pulseOpen, setPulseOpen] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<AtlasEvent | null>(null);
  const [selectedHotspot, setSelectedHotspot] = useState<{
    coordinates: [number, number];
    eventIds: string[];
  } | null>(null);
  const [now] = useState(() => new Date());
  const events = useMemo(() => buildAtlasDemoEvents(now), [now]);
  const currentCity = showComparison ? null : CITY_BY_ID[selectedCity];
  const timelineTimeZone = currentCity?.timeZone ?? CITY_BY_ID.nyc.timeZone;
  const timelineStartDate = dateKeyInZone(now, timelineTimeZone);
  const rangeEvents = useMemo(
    () =>
      filterEventsForPulse(events, {
        now,
        windowDays,
        cityId: showComparison ? null : selectedCity,
        industry,
        timeZone: timelineTimeZone,
      }),
    [
      events,
      industry,
      now,
      selectedCity,
      showComparison,
      timelineTimeZone,
      windowDays,
    ],
  );
  const timelineDays = useMemo(
    () =>
      buildDailyActivity(
        rangeEvents,
        timelineStartDate,
        windowDays,
        timelineTimeZone,
      ),
    [rangeEvents, timelineStartDate, timelineTimeZone, windowDays],
  );
  const visibleEvents = useMemo(
    () =>
      selectedDateKey
        ? filterEventsForDate(rangeEvents, selectedDateKey, timelineTimeZone)
        : rangeEvents,
    [rangeEvents, selectedDateKey, timelineTimeZone],
  );
  const counts = useMemo(
    () =>
      Object.fromEntries(
        CITY_CONFIGURATIONS.map((city) => [
          city.id,
          visibleEvents.filter((event) => event.cityId === city.id).length,
        ]),
      ) as Record<CityId, number>,
    [visibleEvents],
  );
  const industryDistribution = useMemo(
    () => getIndustryDistribution(rangeEvents),
    [rangeEvents],
  );
  const organizerCount = useMemo(
    () => getUniqueOrganizerCount(rangeEvents),
    [rangeEvents],
  );
  const busiestDays = useMemo(
    () =>
      [...timelineDays]
        .filter((day) => day.eventCount > 0)
        .sort(
          (a, b) =>
            b.eventCount - a.eventCount || a.dateKey.localeCompare(b.dateKey),
        )
        .slice(0, 3),
    [timelineDays],
  );
  const connections = useMemo(
    () => buildAtlasConnections(rangeEvents),
    [rangeEvents],
  );
  const displayedConnections = useMemo(() => {
    const eventById = new Map(rangeEvents.map((event) => [event.id, event]));
    if (mode === "network") {
      return selectedEvent
        ? connections.filter(
            (connection) =>
              connection.fromEventId === selectedEvent.id ||
              connection.toEventId === selectedEvent.id,
          )
        : [];
    }
    if (selectedEvent) {
      return connections.filter(
        (connection) =>
          connection.fromEventId === selectedEvent.id ||
          connection.toEventId === selectedEvent.id,
      );
    }
    if (selectedDateKey) {
      return connections.filter((connection) => {
        const from = eventById.get(connection.fromEventId);
        const to = eventById.get(connection.toEventId);
        return (
          (from &&
            dateKeyInZone(from.startsAt, timelineTimeZone) ===
              selectedDateKey) ||
          (to &&
            dateKeyInZone(to.startsAt, timelineTimeZone) === selectedDateKey)
        );
      });
    }
    return connections;
  }, [
    connections,
    mode,
    rangeEvents,
    selectedDateKey,
    selectedEvent,
    timelineTimeZone,
  ]);
  const flowData = useMemo(
    () => buildFlowCollection(rangeEvents, displayedConnections),
    [displayedConnections, rangeEvents],
  );
  const columnData = useMemo(
    () => buildColumnCollection(visibleEvents),
    [visibleEvents],
  );
  const networkNodeData = useMemo(
    () => buildNetworkNodeCollection(rangeEvents, selectedEvent),
    [rangeEvents, selectedEvent],
  );
  const relatedNetworkEvents = useMemo(
    () =>
      selectedEvent
        ? rangeEvents.filter((event) =>
            selectedEvent.network.relatedEventIds.includes(event.id),
          )
        : [],
    [rangeEvents, selectedEvent],
  );

  useEffect(() => {
    if (!isPlaying || timelineDays.length === 0) return;
    const currentIndex = timelineDays.findIndex(
      (day) => day.dateKey === selectedDateKey,
    );
    const interval = window.setInterval(() => {
      const nextIndex = (currentIndex + 1) % timelineDays.length;
      setSelectedDateKey(timelineDays[nextIndex].dateKey);
    }, 1150);
    return () => window.clearInterval(interval);
  }, [isPlaying, selectedDateKey, timelineDays]);

  useEffect(() => {
    let disposed = false;
    let map: MapLibreMap | null = null;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    setReady(false);
    setError(null);
    void import("maplibre-gl")
      .then(
        ({
          Map,
          NavigationControl,
          AttributionControl,
          setWorkerUrl,
          getVersion,
        }) => {
          if (!mapContainer.current || disposed)
            throw new Error("Map container is unavailable.");
          if (
            !mapContainer.current.clientWidth ||
            !mapContainer.current.clientHeight
          ) {
            throw new Error("Map container has no visible dimensions.");
          }
          // MapLibre 6 worker assets are served locally. This must run before Map().
          setWorkerUrl(
            `/maplibre-gl/maplibre-gl-worker.mjs?v=${encodeURIComponent(getVersion())}`,
          );
          map = new Map({
            container: mapContainer.current,
            style: MAP_STYLE,
            center: CITY_BY_ID.nyc.center,
            zoom: CITY_BY_ID.nyc.cityZoom,
            pitch: 61,
            bearing: -14,
            maxPitch: 68,
            attributionControl: false,
            cooperativeGestures: true,
          });
          mapRef.current = map;
          timeout = setTimeout(() => {
            if (!disposed && !map?.isStyleLoaded()) {
              setError(
                "The atlas basemap is taking too long to load. Check your connection and retry.",
              );
            }
          }, 15_000);
          map.addControl(
            new NavigationControl({ visualizePitch: true }),
            "bottom-right",
          );
          map.addControl(
            new AttributionControl({
              compact: true,
              customAttribution: "© OpenFreeMap · © OpenStreetMap contributors",
            }),
            "bottom-left",
          );
          map.on("error", (event) => {
            console.error("City Atlas MapLibre error:", event.error);
            if (!disposed && !map?.isStyleLoaded())
              setError(
                event.error?.message ||
                  "The atlas basemap could not be loaded.",
              );
          });
          map.on("load", () => {
            if (!map || disposed) return;
            if (timeout) clearTimeout(timeout);
            setReady(true);
            setError(null);
            try {
              addAtlasLayers(map, events);
            } catch (layerError) {
              console.error(
                "City Atlas optional layer setup failed:",
                layerError,
              );
            }
          });
          map.on("click", "atlas-city-activity", (event) => {
            const id = event.features?.[0]?.properties?.id as
              CityId | undefined;
            if (id) {
              setSelectedCity(id);
              setShowComparison(false);
              setSelectedEvent(null);
              setSelectedHotspot(null);
              setSelectedDateKey(null);
              setIsPlaying(false);
            }
          });
          map.on("click", "atlas-event-point", (event) => {
            const id = event.features?.[0]?.properties?.id as
              string | undefined;
            const match = events.find((item) => item.id === id);
            if (match) {
              setSelectedCity(match.cityId);
              setShowComparison(false);
              setSelectedEvent(match);
              setSelectedHotspot(null);
              setSelectedDateKey(dateKeyInZone(match.startsAt, match.timeZone));
              setIsPlaying(false);
            }
          });
          map.on("click", "atlas-event-clusters", (event) => {
            const feature = map?.queryRenderedFeatures(event.point, {
              layers: ["atlas-event-clusters"],
            })[0];
            const clusterId = feature?.properties?.cluster_id;
            const source = map?.getSource("atlas-events") as
              GeoJSONSource | undefined;
            if (typeof clusterId !== "number" || !source) return;
            const geometry = feature?.geometry as Point | undefined;
            const coordinates = geometry?.coordinates as
              [number, number] | undefined;
            if (!coordinates) return;
            Promise.all([
              source.getClusterLeaves(
                clusterId,
                Number(feature?.properties?.point_count ?? 100),
                0,
              ),
              source.getClusterExpansionZoom(clusterId),
            ])
              .then(([leaves, zoom]) => {
                if (!map || disposed) return;
                const eventIds = leaves
                  .map((leaf) => leaf.properties?.id)
                  .filter((id): id is string => typeof id === "string");
                setSelectedEvent(null);
                setSelectedHotspot({ coordinates, eventIds });
                map.easeTo({
                  center: coordinates,
                  zoom: Math.max(map.getZoom(), Math.min(zoom, 13.5)),
                  duration: motionDuration(900),
                });
              })
              .catch((clusterError: unknown) => {
                console.error("Could not inspect event cluster:", clusterError);
              });
          });
          map.on("click", "atlas-heatmap-hit-target", (event) => {
            const id = event.features?.[0]?.properties?.id;
            if (typeof id !== "string") return;
            const activeMap = map;
            const anchor = visibleEventsRef.current.find(
              (item) => item.id === id,
            );
            if (!anchor || !activeMap) return;
            const screenPoint = activeMap.project(anchor.venueCoordinates);
            const nearby = visibleEventsRef.current.filter((item) => {
              const point = activeMap.project(item.venueCoordinates);
              return (
                Math.hypot(point.x - screenPoint.x, point.y - screenPoint.y) <=
                64
              );
            });
            setSelectedCity(anchor.cityId);
            setShowComparison(false);
            setSelectedEvent(null);
            setSelectedHotspot({
              coordinates: anchor.venueCoordinates,
              eventIds: nearby.map((item) => item.id),
            });
            activeMap.easeTo({
              center: anchor.venueCoordinates,
              zoom: Math.max(activeMap.getZoom(), 14.1),
              duration: motionDuration(850),
            });
          });
          const openEventFromLayer = (eventId: unknown) => {
            if (typeof eventId !== "string") return;
            const match = events.find((item) => item.id === eventId);
            if (!match) return;
            setSelectedCity(match.cityId);
            setShowComparison(false);
            setSelectedEvent(match);
            setSelectedHotspot(null);
            setSelectedDateKey(dateKeyInZone(match.startsAt, match.timeZone));
            setIsPlaying(false);
          };
          map.on("click", "atlas-flow-line", (event) => {
            openEventFromLayer(event.features?.[0]?.properties?.fromEventId);
          });
          map.on("click", "atlas-network-nodes", (event) => {
            openEventFromLayer(event.features?.[0]?.properties?.id);
          });
          map.on("click", "atlas-activity-columns", (event) => {
            const feature = event.features?.[0];
            const properties = feature?.properties;
            const cityId = properties?.cityId as CityId | undefined;
            const eventIds =
              typeof properties?.eventIds === "string"
                ? properties.eventIds.split(",").filter(Boolean)
                : [];
            const longitude = Number(properties?.longitude);
            const latitude = Number(properties?.latitude);
            if (
              !cityId ||
              !eventIds.length ||
              !Number.isFinite(longitude) ||
              !Number.isFinite(latitude)
            )
              return;
            setSelectedCity(cityId);
            setShowComparison(false);
            setSelectedEvent(null);
            setSelectedHotspot({
              coordinates: [longitude, latitude],
              eventIds,
            });
          });
          for (const layerId of [
            "atlas-city-activity",
            "atlas-event-point",
            "atlas-event-clusters",
            "atlas-flow-line",
            "atlas-network-line",
            "atlas-network-nodes",
            "atlas-activity-columns",
            "atlas-heatmap-hit-target",
          ]) {
            map.on("mouseenter", layerId, () => {
              if (map) map.getCanvas().style.cursor = "pointer";
            });
            map.on("mouseleave", layerId, () => {
              if (map) map.getCanvas().style.cursor = "";
            });
          }
        },
      )
      .catch((initializationError: unknown) => {
        console.error("City Atlas initialization failed:", initializationError);
        setError(
          initializationError instanceof Error
            ? initializationError.message
            : "The atlas could not be initialized.",
        );
      });
    return () => {
      disposed = true;
      if (timeout) clearTimeout(timeout);
      map?.remove();
      mapRef.current = null;
    };
    // The initial source is refreshed once the map has loaded and on filter changes below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    visibleEventsRef.current = visibleEvents;
    (map.getSource("atlas-events") as GeoJSONSource | undefined)?.setData(
      eventCollection(visibleEvents),
    );
    (map.getSource("atlas-density") as GeoJSONSource | undefined)?.setData(
      eventCollection(visibleEvents),
    );
    (
      map.getSource("atlas-individual-events") as GeoJSONSource | undefined
    )?.setData(eventCollection(visibleEvents));
    (map.getSource("atlas-event-halos") as GeoJSONSource | undefined)?.setData(
      eventCollection(visibleEvents),
    );
    const cityFeatures = cityCollection(counts);
    (map.getSource("atlas-cities") as GeoJSONSource | undefined)?.setData(
      cityFeatures,
    );
    (map.getSource("atlas-flow") as GeoJSONSource | undefined)?.setData(
      flowData,
    );
    (map.getSource("atlas-columns") as GeoJSONSource | undefined)?.setData(
      columnData,
    );
    (
      map.getSource("atlas-network-events") as GeoJSONSource | undefined
    )?.setData(networkNodeData);
  }, [columnData, counts, flowData, networkNodeData, ready, visibleEvents]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setFilter("atlas-event-selected", [
      "==",
      ["get", "id"],
      selectedEvent?.id ?? "",
    ]);
    const selectedSource = map.getSource("atlas-hotspot-selection") as
      GeoJSONSource | undefined;
    selectedSource?.setData({
      type: "FeatureCollection",
      features: selectedHotspot
        ? [
            {
              type: "Feature",
              geometry: {
                type: "Point",
                coordinates: selectedHotspot.coordinates,
              },
              properties: {},
            },
          ]
        : [],
    });
  }, [ready, selectedEvent, selectedHotspot]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (showComparison && selectedHotspot) return;
    const selectedCoordinates =
      selectedEvent?.venueCoordinates ??
      selectedHotspot?.coordinates ??
      currentCity?.center;
    if (!showComparison && selectedCoordinates) {
      map.flyTo({
        center: selectedCoordinates,
        zoom: selectedEvent || selectedHotspot ? 14.2 : currentCity!.cityZoom,
        pitch: selectedEvent ? 64 : 61,
        bearing: selectedEvent ? -14 : -14,
        duration: motionDuration(
          selectedEvent || selectedHotspot ? 1050 : 1650,
        ),
      });
    } else {
      map.flyTo({
        center: NATIONAL_VIEW,
        zoom: 3.2,
        pitch: 0,
        bearing: 0,
        duration: motionDuration(1350),
      });
    }
  }, [currentCity, ready, selectedEvent, selectedHotspot, showComparison]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const individual = mode === "events";
    const clusters = mode === "clusters";
    const flow = mode === "flow";
    const columns = mode === "columns";
    const network = mode === "network";
    map.setLayoutProperty(
      "atlas-event-density",
      "visibility",
      mode === "heatmap" ? "visible" : "none",
    );
    map.setLayoutProperty(
      "atlas-heatmap-hit-target",
      "visibility",
      mode === "heatmap" ? "visible" : "none",
    );
    map.setLayoutProperty(
      "atlas-event-point",
      "visibility",
      individual || clusters ? "visible" : "none",
    );
    map.setLayoutProperty(
      "atlas-event-halo",
      "visibility",
      individual || clusters ? "visible" : "none",
    );
    map.setLayerZoomRange("atlas-event-point", individual ? 7 : 13, 24);
    map.setLayerZoomRange("atlas-event-halo", individual ? 7 : 13, 24);
    map.setLayoutProperty(
      "atlas-event-clusters",
      "visibility",
      clusters ? "visible" : "none",
    );
    map.setLayoutProperty(
      "atlas-event-cluster-count",
      "visibility",
      clusters ? "visible" : "none",
    );
    map.setLayoutProperty(
      "atlas-flow-line",
      "visibility",
      flow ? "visible" : "none",
    );
    map.setLayoutProperty(
      "atlas-flow-pulse",
      "visibility",
      flow ? "visible" : "none",
    );
    map.setLayoutProperty(
      "atlas-activity-columns",
      "visibility",
      columns ? "visible" : "none",
    );
    map.setLayoutProperty(
      "atlas-column-outline",
      "visibility",
      columns ? "visible" : "none",
    );
    map.setLayoutProperty(
      "atlas-network-line",
      "visibility",
      network ? "visible" : "none",
    );
    map.setLayoutProperty(
      "atlas-network-nodes",
      "visibility",
      network ? "visible" : "none",
    );
  }, [mode, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const heat =
      industry === "All industries" ? "#d1b58e" : INDUSTRY_COLORS[industry];
    map.setPaintProperty("atlas-event-density", "heatmap-color", [
      "interpolate",
      ["linear"],
      ["heatmap-density"],
      0,
      "rgba(90,112,119,0)",
      0.18,
      colorWithOpacity(heat, 0.28),
      0.48,
      colorWithOpacity(heat, 0.58),
      0.82,
      colorWithOpacity(heat, 0.86),
      1,
      "#f3e4c8",
    ]);
    map.setPaintProperty("atlas-event-point", "circle-color", [
      "match",
      ["get", "industry"],
      "AI",
      INDUSTRY_COLORS.AI,
      "Technology",
      INDUSTRY_COLORS.Technology,
      "Finance",
      INDUSTRY_COLORS.Finance,
      "Startups",
      INDUSTRY_COLORS.Startups,
      "#d1b58e",
    ]);
    map.setPaintProperty("atlas-event-clusters", "circle-color", [
      "case",
      [
        ">=",
        ["get", "industry_ai"],
        [
          "max",
          ["get", "industry_technology"],
          ["get", "industry_finance"],
          ["get", "industry_startups"],
        ],
      ],
      INDUSTRY_COLORS.AI,
      [
        ">=",
        ["get", "industry_technology"],
        ["max", ["get", "industry_finance"], ["get", "industry_startups"]],
      ],
      INDUSTRY_COLORS.Technology,
      [">=", ["get", "industry_finance"], ["get", "industry_startups"]],
      INDUSTRY_COLORS.Finance,
      INDUSTRY_COLORS.Startups,
    ]);
  }, [industry, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (
      !map ||
      !ready ||
      flowData.features.length === 0 ||
      (mode !== "flow" && mode !== "network") ||
      (mode === "network" && !selectedEvent)
    )
      return;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reducedMotion) return;
    let frame = 0;
    let lastUpdate = 0;
    const animateRoutePulse = () => {
      frame = window.requestAnimationFrame(animateRoutePulse);
      const now = performance.now();
      if (now - lastUpdate < 70) return;
      lastUpdate = now;
      const phase = (now % 2500) / 2500;
      const center = 0.06 + phase * 0.88;
      const start = Math.max(0, center - 0.07);
      const end = Math.min(1, center + 0.07);
      map.setPaintProperty("atlas-flow-pulse", "line-gradient", [
        "interpolate",
        ["linear"],
        ["line-progress"],
        0,
        "rgba(255,255,255,0)",
        start,
        "rgba(255,255,255,0)",
        center,
        "rgba(255,240,205,0.95)",
        end,
        "rgba(255,255,255,0)",
        1,
        "rgba(255,255,255,0)",
      ]);
    };
    frame = window.requestAnimationFrame(animateRoutePulse);
    return () => window.cancelAnimationFrame(frame);
  }, [flowData.features.length, mode, ready, selectedEvent]);

  const chooseCity = useCallback((cityId: CityId) => {
    setSelectedCity(cityId);
    setShowComparison(false);
    setSelectedEvent(null);
    setSelectedDateKey(null);
    setSelectedHotspot(null);
    setIsPlaying(false);
  }, []);
  const chooseEvent = useCallback((event: AtlasEvent) => {
    setSelectedCity(event.cityId);
    setShowComparison(false);
    setSelectedEvent(event);
    setSelectedHotspot(null);
    setSelectedDateKey(dateKeyInZone(event.startsAt, event.timeZone));
    setIsPlaying(false);
  }, []);

  const hotspotEvents = selectedHotspot
    ? visibleEvents.filter((event) =>
        selectedHotspot.eventIds.includes(event.id),
      )
    : null;
  const cityEvents = (hotspotEvents ?? visibleEvents).filter(
    (event) => event.cityId === selectedCity,
  );
  const pulseEvents = showComparison ? visibleEvents : cityEvents;
  const selectedPeriodCount = visibleEvents.length;
  const maxActivity = Math.max(1, ...timelineDays.map((day) => day.eventCount));

  useEffect(() => {
    if (
      selectedEvent &&
      !visibleEvents.some((event) => event.id === selectedEvent.id)
    ) {
      setSelectedEvent(null);
    }
  }, [selectedEvent, visibleEvents]);

  return (
    <main className="living-nyc city-atlas">
      <div
        ref={mapContainer}
        className="living-map atlas-map"
        aria-label="Real geographic basemap with synthetic event activity for three US cities"
      />
      <div className="map-grain atlas-map-wash" aria-hidden="true" />

      <header className="living-topbar atlas-header">
        <Link
          href="/visual-demo/living-nyc"
          className="living-brand atlas-brand"
          aria-label="Opportunity Map home"
        >
          <span>OM</span>
          <i>FIELD NOTES / CITY ATLAS</i>
        </Link>
        <div className="living-top-title">
          <span>
            {showComparison
              ? "THREE CITY COMPARISON"
              : CITY_BY_ID[selectedCity].name.toUpperCase()}
          </span>
          <strong>
            {showComparison
              ? "Activity, side by side."
              : "Opportunity, in motion."}
          </strong>
        </div>
        <span className="demo-stamp atlas-demo-tag">DEMO DATA · SYNTHETIC</span>
      </header>

      <nav
        className="borough-nav atlas-city-switcher"
        aria-label="Choose a city"
      >
        {CITY_CONFIGURATIONS.map((city) => (
          <button
            key={city.id}
            type="button"
            aria-pressed={!showComparison && selectedCity === city.id}
            onClick={() => chooseCity(city.id)}
          >
            {city.id === "nyc" ? "New York" : city.name}
          </button>
        ))}
        <button
          type="button"
          className="atlas-compare-button"
          aria-pressed={showComparison}
          onClick={() => {
            setShowComparison(true);
            setSelectedEvent(null);
            setSelectedHotspot(null);
            setSelectedDateKey(null);
            setIsPlaying(false);
          }}
        >
          Compare Cities
        </button>
      </nav>

      <section
        className="pulse-rail atlas-pulse"
        aria-label="Event activity pulse"
      >
        <div className="rail-heading">
          <span className="rail-mark" aria-hidden="true" />
          <div>
            <span>THE PULSE</span>
            <small>Illustrative event activity · not live</small>
          </div>
          <button
            type="button"
            aria-expanded={pulseOpen}
            aria-label={pulseOpen ? "Collapse pulse" : "Expand pulse"}
            onClick={() => setPulseOpen((open) => !open)}
          >
            {pulseOpen ? "−" : "+"}
          </button>
        </div>
        {pulseOpen &&
          pulseEvents.slice(0, 3).map((event) => (
            <button
              key={event.id}
              type="button"
              className={`rail-item atlas-pulse-item ${selectedEvent?.id === event.id ? "is-current" : ""}`}
              onClick={() => chooseEvent(event)}
            >
              <span>{event.industry}</span>
              <strong>{event.title}</strong>
              <small>{formatShortDate(event.startsAt)} · synthetic event</small>
            </button>
          ))}
      </section>

      <section
        className="map-caption atlas-caption"
        aria-label="Event activity filters"
      >
        <div className="caption-number">
          {currentCity?.region.toUpperCase() ?? "US ACTIVITY"}{" "}
          <span>/ CITY ATLAS</span>
        </div>
        <h1>
          Events, in
          <br />
          <em>their element.</em>
        </h1>
        <p>
          {currentCity?.name ?? "New York · San Francisco · Las Vegas"} /
          industry activity atlas
        </p>
        <div className="atlas-filter-stack">
          <label className="signal-filter">
            INDUSTRY
            <select
              aria-label="Filter by industry"
              value={industry}
              onChange={(event) => {
                setIndustry(event.target.value as Industry | "All industries");
                setSelectedDateKey(null);
                setSelectedHotspot(null);
                setIsPlaying(false);
              }}
            >
              <option>All industries</option>
              {INDUSTRIES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <div
            className="signal-filter atlas-time-filter"
            role="group"
            aria-label="Upcoming time window"
          >
            NEXT
            {WINDOWS.map((days) => (
              <button
                key={days}
                type="button"
                aria-pressed={windowDays === days}
                onClick={() => {
                  setWindowDays(days);
                  setSelectedDateKey(null);
                  setSelectedHotspot(null);
                  setIsPlaying(false);
                }}
              >
                {days}D
              </button>
            ))}
          </div>
          <label className="signal-filter atlas-mode-select">
            MAP LAYER
            <select
              aria-label="Choose map visualization layer"
              value={mode}
              onChange={(event) => setMode(event.target.value as ActivityMode)}
            >
              <option value="heatmap">Living Heatmap</option>
              <option value="flow">City Flow</option>
              <option value="columns">Activity Columns</option>
              <option value="network">Opportunity Network</option>
              <option value="events">Individual Events</option>
              <option value="clusters">Geographic Clusters</option>
            </select>
          </label>
          <div
            className="atlas-legend"
            aria-label={
              mode === "flow" || mode === "network"
                ? "Connection type legend"
                : "Industry colors and map legend"
            }
          >
            {mode === "flow" || mode === "network" ? (
              <>
                {Object.entries(FLOW_TYPE_COLORS).map(([type, color]) => (
                  <span key={type}>
                    <i style={{ "--industry-color": color } as CSSProperties} />
                    {type.replaceAll("-", " ")}
                  </span>
                ))}
              </>
            ) : (
              INDUSTRIES.map((item) => (
                <span key={item}>
                  <i
                    style={
                      {
                        "--industry-color": INDUSTRY_COLORS[item],
                      } as CSSProperties
                    }
                  />
                  {item}
                </span>
              ))
            )}
            {mode === "heatmap" && (
              <div
                className="atlas-heat-intensity"
                aria-label="Lower to higher relative concentration"
              >
                <span>LOW</span>
                <i
                  style={
                    {
                      "--heat-color":
                        industry === "All industries"
                          ? "#d1b58e"
                          : INDUSTRY_COLORS[industry],
                    } as CSSProperties
                  }
                />
                <span>HIGH</span>
              </div>
            )}
            <small>
              {mode === "heatmap"
                ? "Relative concentration · not events per km²"
                : mode === "flow"
                  ? "Program relationships · not people or capital movement"
                  : mode === "columns"
                    ? "Column height represents matching event count"
                    : mode === "network"
                      ? "Synthetic links · select an event to explore"
                      : mode === "clusters"
                        ? "Cluster totals from matching event records"
                        : "Each point is one synthetic demo event"}
            </small>
          </div>
        </div>
        <div className="caption-footer">
          <span>
            {visibleEvents.length.toString().padStart(2, "0")} DEMO EVENTS
          </span>
          <span>
            {ready
              ? "CITY MAP READY"
              : error
                ? "MAP UNAVAILABLE"
                : "LOADING CITY"}
          </span>
        </div>
        {error && (
          <div className="map-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
            >
              Retry map
            </button>
          </div>
        )}
      </section>

      <section
        className="signal-detail atlas-detail"
        aria-label={
          selectedHotspot
            ? "Selected geographic activity hotspot"
            : selectedEvent
              ? "Selected demo event"
              : currentCity
                ? `${currentCity.name} demo events`
                : "City comparison"
        }
      >
        {selectedHotspot ? (
          <>
            <div className="detail-index">
              <span>SELECTED HOTSPOT · SYNTHETIC ACTIVITY</span>
              <button
                type="button"
                onClick={() => setSelectedHotspot(null)}
                aria-label="Close hotspot details"
              >
                ×
              </button>
            </div>
            <span className="detail-place">
              {hotspotEvents?.length &&
              new Set(hotspotEvents.map((event) => event.illustrativeArea))
                .size === 1
                ? `ILLUSTRATIVE AREA · ${hotspotEvents[0].illustrativeArea.toUpperCase()}`
                : "MAPPED ACTIVITY AREA"}
            </span>
            <h2>{hotspotEvents?.length ?? 0} matching events</h2>
            <p>
              {hotspotEvents?.length
                ? "A geographic cluster from the current city, industry, date range, and selected date."
                : "No events in this hotspot match the current filters."}
            </p>
            <div className="atlas-hotspot-breakdown">
              {INDUSTRIES.map((name) => {
                const count =
                  hotspotEvents?.filter((event) => event.industry === name)
                    .length ?? 0;
                return (
                  <span key={name}>
                    <i
                      style={
                        {
                          "--industry-color": INDUSTRY_COLORS[name],
                        } as CSSProperties
                      }
                    />
                    {name} <b>{count}</b>
                  </span>
                );
              })}
            </div>
            <div className="atlas-event-provenance">
              Organizers:{" "}
              {hotspotEvents?.length
                ? new Set(hotspotEvents.map((event) => event.organizer)).size
                : 0}
              <br />
              Upcoming dates:{" "}
              {hotspotEvents?.length
                ? [
                    ...new Set(
                      hotspotEvents
                        .map((event) =>
                          dateKeyInZone(event.startsAt, event.timeZone),
                        )
                        .sort(),
                    ),
                  ]
                    .slice(0, 4)
                    .map((date) => formatDateKeyLabel(date, timelineTimeZone))
                    .join(" · ")
                : "None in current filters"}
              <br />
              {hotspotEvents?.length &&
              new Set(hotspotEvents.map((event) => event.illustrativeArea))
                .size > 1
                ? "Area: multiple illustrative map points"
                : "Area names describe synthetic placement only"}
            </div>
            <div className="atlas-hotspot-events">
              {hotspotEvents?.slice(0, 6).map((event) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => chooseEvent(event)}
                >
                  <span>{event.title}</span>
                  <small>
                    {formatShortDate(event.startsAt)} · {event.industry}
                  </small>
                </button>
              ))}
            </div>
          </>
        ) : selectedEvent ? (
          <>
            <div className="detail-index">
              <span>{selectedEvent.industry} · SYNTHETIC</span>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close event details"
              >
                ×
              </button>
            </div>
            <span className="detail-place">
              {selectedEvent.cityId.replaceAll("-", " ").toUpperCase()} / EVENT
              NOTE
            </span>
            <h2>{selectedEvent.title}</h2>
            <p>
              {formatDate(selectedEvent.startsAt, selectedEvent.timeZone)} ·{" "}
              {formatTime(selectedEvent.startsAt, selectedEvent.timeZone)} –{" "}
              {formatTime(selectedEvent.endsAt, selectedEvent.timeZone)}
              <br />
              {selectedEvent.description}
            </p>
            <div className="detail-kind">
              {selectedEvent.venueLabel}
              <span>·</span> {selectedEvent.eventType}
            </div>
            <div className="atlas-event-provenance">
              Organizer: {selectedEvent.organizer}
              <br />
              Source: {selectedEvent.source.name}
              <br />
              State: {selectedEvent.verificationState}
            </div>
            <section
              className="atlas-network-panel"
              aria-label="Synthetic opportunity network"
            >
              <div className="atlas-network-heading">
                <strong>Opportunity Network</strong>
                <span>DEMO RELATIONSHIPS</span>
              </div>
              <div className="atlas-network-links">
                <div>
                  <small>ORGANIZER</small>
                  <b>{selectedEvent.organizer}</b>
                </div>
                <div>
                  <small>CONFERENCE SERIES</small>
                  <b>
                    Demo Series{" "}
                    {selectedEvent.network.seriesId.split("-").at(-1)}
                  </b>
                </div>
                <div>
                  <small>COMPANY</small>
                  <b>{selectedEvent.network.company}</b>
                </div>
                <div>
                  <small>LEARNING RESOURCE</small>
                  <b>{selectedEvent.network.learningResource}</b>
                </div>
                <div>
                  <small>CAREER OPPORTUNITY</small>
                  <b>{selectedEvent.network.careerOpportunity}</b>
                </div>
              </div>
              <div className="atlas-related-events">
                <small>RELATED EVENTS IN NEXT {windowDays} DAYS</small>
                {relatedNetworkEvents.length ? (
                  relatedNetworkEvents.slice(0, 3).map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => chooseEvent(event)}
                    >
                      <span>{event.title}</span>
                      <i>
                        {event.cityId === "nyc"
                          ? "New York"
                          : CITY_BY_ID[event.cityId].name}{" "}
                        · {formatShortDate(event.startsAt)}
                      </i>
                    </button>
                  ))
                ) : (
                  <span className="atlas-network-empty">
                    No related events match this city, industry, and time range.
                  </span>
                )}
              </div>
              <p>
                All connected entities and opportunities are synthetic examples.
                Lines represent explicit demo program relationships, not
                movement of people or capital.
              </p>
            </section>
            <a
              className="atlas-event-link"
              href={selectedEvent.registrationUrl}
              target="_blank"
              rel="noreferrer"
            >
              Demo event link <span>↗</span>
            </a>
          </>
        ) : currentCity ? (
          <>
            <div className="detail-index">
              <span>{currentCity.region.toUpperCase()} / ACTIVITY VIEW</span>
              <span>{cityEvents.length.toString().padStart(2, "0")}</span>
            </div>
            <h2>{currentCity.name}</h2>
            <span className="detail-place">
              {industry === "All industries"
                ? "ALL INDUSTRIES"
                : industry.toUpperCase()}{" "}
              / NEXT {windowDays} DAYS
            </span>
            <p>
              {cityEvents.length
                ? `${cityEvents.length} illustrative events match these filters.`
                : "No synthetic events match these filters."}
            </p>
            <div className="detail-kind">
              Activity volume only<span>·</span> No city score
            </div>
            <div className="atlas-summary" aria-label="City activity summary">
              <div>
                <span>
                  {selectedDateKey ? "ON SELECTED DATE" : "EVENTS IN PERIOD"}
                </span>
                <strong>{selectedPeriodCount}</strong>
              </div>
              <div>
                <span>UPCOMING IN RANGE</span>
                <strong>{rangeEvents.length}</strong>
              </div>
              <div>
                <span>ORGANIZERS IN RANGE</span>
                <strong>{organizerCount}</strong>
              </div>
              <div className="atlas-summary-wide">
                <span>INDUSTRY DISTRIBUTION · RANGE TOTAL</span>
                <small>
                  {INDUSTRIES.map(
                    (name) => `${name} ${industryDistribution.get(name) ?? 0}`,
                  ).join(" · ")}
                </small>
              </div>
              <div className="atlas-summary-wide">
                <span>BUSIEST DATES · RANGE TOTAL</span>
                <small>
                  {busiestDays.length
                    ? busiestDays
                        .map(
                          (day) =>
                            `${formatDateKeyLabel(day.dateKey, timelineTimeZone)} (${day.eventCount})`,
                        )
                        .join(" · ")
                    : "No events in range"}
                </small>
              </div>
            </div>
            {currentCity.livingCityModule && (
              <Link
                className="atlas-event-link"
                href={currentCity.livingCityModule}
              >
                Open the original Living NYC experience <span>↗</span>
              </Link>
            )}
          </>
        ) : (
          <>
            <div className="detail-index">
              <span>COMPARE CITIES · SYNTHETIC VOLUME</span>
              <button
                type="button"
                onClick={() => setShowComparison(false)}
                aria-label="Return to city view"
              >
                ×
              </button>
            </div>
            <h2>Activity, side by side.</h2>
            <p>
              Illustrative event counts for the selected filters and time
              window.
            </p>
            {CITY_CONFIGURATIONS.map((city) => (
              <button
                key={city.id}
                type="button"
                className="atlas-compare-row"
                onClick={() => chooseCity(city.id)}
              >
                <span>{city.id === "nyc" ? "New York" : city.name}</span>
                <strong>{counts[city.id].toString().padStart(2, "0")}</strong>
              </button>
            ))}
            <div className="detail-kind">
              Synthetic activity volume<span>·</span> No city score
            </div>
          </>
        )}
      </section>

      {currentCity && (
        <section
          className="signal-list atlas-event-list"
          aria-label="Events in this city"
        >
          <div className="list-head">
            <span>{selectedHotspot ? "IN THIS HOTSPOT" : "IN THIS VIEW"}</span>
            <span>{cityEvents.length} EVENTS</span>
          </div>
          {cityEvents.slice(0, 5).map((event, index) => (
            <button
              key={event.id}
              type="button"
              className={selectedEvent?.id === event.id ? "selected" : ""}
              onClick={() => chooseEvent(event)}
            >
              <span className="list-index">0{index + 1}</span>
              <span>
                <strong>{event.title}</strong>
                <small>
                  {formatShortDate(event.startsAt)} · {event.industry}
                </small>
              </span>
              <span className="list-arrow">↗</span>
            </button>
          ))}
          {!cityEvents.length && (
            <p className="no-signals">No demo events match this view.</p>
          )}
        </section>
      )}

      <section
        className="atlas-timeline"
        aria-label="Daily event activity timeline"
      >
        <div className="atlas-timeline-head">
          <div className="atlas-timeline-title">
            <span>CITY PULSE / DAILY ACTIVITY</span>
            <strong>
              {selectedDateKey
                ? formatDateKeyLabel(selectedDateKey, timelineTimeZone)
                : `All dates · next ${windowDays} days`}
            </strong>
          </div>
          <div className="atlas-timeline-metrics" aria-live="polite">
            <span>
              <b>{selectedPeriodCount.toString().padStart(2, "0")}</b>{" "}
              {selectedDateKey ? "on date" : "in period"}
            </span>
            <span>
              <b>{rangeEvents.length.toString().padStart(2, "0")}</b> upcoming
            </span>
            <span>
              <b>{organizerCount.toString().padStart(2, "0")}</b> hosts
            </span>
          </div>
          <div
            className="atlas-playback"
            role="group"
            aria-label="Timeline playback controls"
          >
            <button
              type="button"
              aria-label={isPlaying ? "Pause timeline" : "Play timeline"}
              aria-pressed={isPlaying}
              onClick={() => setIsPlaying((playing) => !playing)}
            >
              {isPlaying ? "Ⅱ" : "▶"}
            </button>
            <button
              type="button"
              aria-label="Reset timeline to all dates"
              onClick={() => {
                setIsPlaying(false);
                setSelectedDateKey(null);
                setSelectedEvent(null);
              }}
            >
              ↺
            </button>
          </div>
        </div>
        <div
          className="atlas-timeline-chart"
          role="group"
          aria-label={`${windowDays}-day event distribution`}
        >
          <div
            className="atlas-timeline-bars"
            style={{ "--day-count": timelineDays.length } as CSSProperties}
          >
            {timelineDays.map((day, index) => {
              const showTick =
                windowDays === 7 ||
                index === 0 ||
                index === timelineDays.length - 1 ||
                index % (windowDays === 30 ? 5 : 14) === 0;
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  className={`atlas-day-button ${selectedDateKey === day.dateKey ? "is-selected" : ""}`}
                  style={
                    {
                      "--bar-height": `${Math.max(day.eventCount ? 13 : 3, (day.eventCount / maxActivity) * 100)}%`,
                    } as CSSProperties
                  }
                  aria-label={`${formatDateKeyLabel(day.dateKey, timelineTimeZone)}, ${day.eventCount} synthetic events`}
                  aria-pressed={selectedDateKey === day.dateKey}
                  aria-current={
                    selectedDateKey === day.dateKey ? "date" : undefined
                  }
                  tabIndex={
                    selectedDateKey === day.dateKey ||
                    (!selectedDateKey && index === 0)
                      ? 0
                      : -1
                  }
                  onClick={() => {
                    setSelectedDateKey(day.dateKey);
                    setIsPlaying(false);
                  }}
                  onKeyDown={(event) => {
                    if (
                      event.key !== "ArrowLeft" &&
                      event.key !== "ArrowRight" &&
                      event.key !== "Home" &&
                      event.key !== "End"
                    )
                      return;
                    event.preventDefault();
                    const nextIndex =
                      event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? timelineDays.length - 1
                          : Math.max(
                              0,
                              Math.min(
                                timelineDays.length - 1,
                                index + (event.key === "ArrowRight" ? 1 : -1),
                              ),
                            );
                    const buttons =
                      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                        ".atlas-day-button",
                      );
                    buttons?.[nextIndex]?.focus();
                    setSelectedDateKey(timelineDays[nextIndex].dateKey);
                    setIsPlaying(false);
                  }}
                >
                  <span className="atlas-bar-track">
                    <i />
                  </span>
                  {showTick && <small>{formatTimelineTick(day.dateKey)}</small>}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="demo-warning atlas-warning" role="note">
        Synthetic event examples and placements · not live activity or real
        event listings
      </div>
      <div className="map-credit atlas-credit">
        Basemap{" "}
        <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
          OpenFreeMap
        </a>{" "}
        · © OpenStreetMap contributors
      </div>
    </main>
  );
}

function addAtlasLayers(map: MapLibreMap, events: AtlasEvent[]) {
  const styleLayers = map.getStyle().layers ?? [];
  tuneAtlasStyle(map, styleLayers);
  const firstLabel = styleLayers.find((layer) => layer.type === "symbol")?.id;
  if (map.getSource("openmaptiles") && !map.getLayer("atlas-buildings")) {
    map.addLayer(
      {
        id: "atlas-buildings",
        source: "openmaptiles",
        "source-layer": "building",
        type: "fill-extrusion",
        minzoom: 11.5,
        paint: {
          "fill-extrusion-color": [
            "interpolate",
            ["linear"],
            ["to-number", ["get", "render_height"], 0],
            0,
            "#77828a",
            18,
            "#b0aa9e",
            90,
            "#d0c7b8",
            300,
            "#e0d7c9",
          ],
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 12],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.94,
          "fill-extrusion-vertical-gradient": true,
        },
      },
      firstLabel,
    );
  }
  const cityFeatures = cityCollection(
    Object.fromEntries(
      CITY_CONFIGURATIONS.map((city) => [
        city.id,
        events.filter((event) => event.cityId === city.id).length,
      ]),
    ) as Record<CityId, number>,
  );
  map.addSource("atlas-cities", { type: "geojson", data: cityFeatures });
  map.addSource("atlas-events", {
    type: "geojson",
    data: eventCollection(events),
    cluster: true,
    clusterRadius: 48,
    clusterMaxZoom: 13,
    clusterProperties: {
      industry_ai: ["+", ["case", ["==", ["get", "industry"], "AI"], 1, 0]],
      industry_technology: [
        "+",
        ["case", ["==", ["get", "industry"], "Technology"], 1, 0],
      ],
      industry_finance: [
        "+",
        ["case", ["==", ["get", "industry"], "Finance"], 1, 0],
      ],
      industry_startups: [
        "+",
        ["case", ["==", ["get", "industry"], "Startups"], 1, 0],
      ],
    },
  });
  map.addSource("atlas-density", {
    type: "geojson",
    data: eventCollection(events),
  });
  map.addSource("atlas-individual-events", {
    type: "geojson",
    data: eventCollection(events),
  });
  map.addSource("atlas-event-halos", {
    type: "geojson",
    data: eventCollection(events),
  });
  map.addSource("atlas-hotspot-selection", {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
  });
  map.addSource("atlas-flow", {
    type: "geojson",
    data: buildFlowCollection(events, buildAtlasConnections(events)),
    lineMetrics: true,
  });
  map.addSource("atlas-columns", {
    type: "geojson",
    data: buildColumnCollection(events),
  });
  map.addSource("atlas-network-events", {
    type: "geojson",
    data: buildNetworkNodeCollection([], null),
  });
  map.addLayer({
    id: "atlas-hotspot-ring",
    source: "atlas-hotspot-selection",
    type: "circle",
    paint: {
      "circle-radius": 27,
      "circle-color": "#d9b47e",
      "circle-opacity": 0.12,
      "circle-stroke-color": "#f3d49e",
      "circle-stroke-width": 2,
      "circle-stroke-opacity": 0.9,
    },
  });
  map.addLayer({
    id: "atlas-event-density",
    source: "atlas-density",
    type: "heatmap",
    minzoom: 8,
    maxzoom: 20,
    layout: { visibility: "none" },
    paint: {
      "heatmap-weight": 1,
      "heatmap-intensity": [
        "interpolate",
        ["linear"],
        ["zoom"],
        8,
        0.75,
        12,
        1.75,
        15,
        2.2,
      ],
      "heatmap-radius": [
        "interpolate",
        ["linear"],
        ["zoom"],
        8,
        30,
        12,
        72,
        16,
        94,
      ],
      "heatmap-opacity": 0.84,
      "heatmap-color": [
        "interpolate",
        ["linear"],
        ["heatmap-density"],
        0,
        "rgba(90,112,119,0)",
        0.12,
        "#63877f",
        0.34,
        "#d0b890",
        0.68,
        "#d38a71",
        1,
        "#f3e4c8",
      ],
    },
  });
  map.addLayer({
    id: "atlas-heatmap-hit-target",
    source: "atlas-individual-events",
    type: "circle",
    minzoom: 7,
    layout: { visibility: "visible" },
    paint: {
      "circle-radius": 26,
      "circle-color": "#f3efe5",
      "circle-opacity": 0.015,
      "circle-stroke-opacity": 0,
    },
  });
  map.addLayer({
    id: "atlas-event-clusters",
    source: "atlas-events",
    type: "circle",
    filter: ["has", "point_count"],
    maxzoom: 14,
    layout: { visibility: "none" },
    paint: {
      "circle-radius": [
        "interpolate",
        ["linear"],
        ["get", "point_count"],
        1,
        13,
        4,
        20,
        10,
        29,
      ],
      "circle-color": INDUSTRY_COLORS.AI,
      "circle-opacity": 0.92,
      "circle-stroke-color": "#f2e8d8",
      "circle-stroke-width": 1.5,
    },
  });
  map.addLayer({
    id: "atlas-event-cluster-count",
    source: "atlas-events",
    type: "symbol",
    filter: ["has", "point_count"],
    maxzoom: 14,
    layout: {
      visibility: "none",
      "text-field": ["get", "point_count_abbreviated"],
      "text-font": ["Noto Sans Regular"],
      "text-size": 11,
    },
    paint: {
      "text-color": "#fff7ec",
      "text-halo-color": "#18242a",
      "text-halo-width": 1.2,
    },
  });
  map.addLayer({
    id: "atlas-event-halo",
    source: "atlas-event-halos",
    type: "circle",
    minzoom: 7,
    layout: { visibility: "visible" },
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 9, 14, 14],
      "circle-color": [
        "match",
        ["get", "industry"],
        "AI",
        INDUSTRY_COLORS.AI,
        "Technology",
        INDUSTRY_COLORS.Technology,
        "Finance",
        INDUSTRY_COLORS.Finance,
        "Startups",
        INDUSTRY_COLORS.Startups,
        "#d1b58e",
      ],
      "circle-blur": 0.75,
      "circle-opacity": 0.22,
    },
  });
  map.addLayer({
    id: "atlas-event-point",
    source: "atlas-individual-events",
    type: "circle",
    filter: ["!", ["has", "point_count"]],
    minzoom: 7,
    layout: { visibility: "visible" },
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 4, 14, 7],
      "circle-color": INDUSTRY_COLORS.AI,
      "circle-stroke-color": "#f6efe2",
      "circle-stroke-width": 1.5,
      "circle-opacity": 0.96,
    },
  });
  map.addLayer({
    id: "atlas-event-selected",
    source: "atlas-individual-events",
    type: "circle",
    minzoom: 7,
    filter: ["==", ["get", "id"], ""],
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 9, 14, 13],
      "circle-color": "rgba(0,0,0,0)",
      "circle-stroke-color": "#f4d39a",
      "circle-stroke-width": 2.5,
      "circle-stroke-opacity": 0.98,
    },
  });
  map.addLayer({
    id: "atlas-activity-columns",
    source: "atlas-columns",
    type: "fill-extrusion",
    minzoom: 10,
    layout: { visibility: "none" },
    paint: {
      "fill-extrusion-color": [
        "match",
        ["get", "industry"],
        "AI",
        INDUSTRY_COLORS.AI,
        "Technology",
        INDUSTRY_COLORS.Technology,
        "Finance",
        INDUSTRY_COLORS.Finance,
        "Startups",
        INDUSTRY_COLORS.Startups,
        "#d1b58e",
      ],
      "fill-extrusion-height": ["get", "height"],
      "fill-extrusion-base": 0,
      "fill-extrusion-opacity": 0.9,
      "fill-extrusion-vertical-gradient": false,
    },
  });
  map.addLayer({
    id: "atlas-column-outline",
    source: "atlas-columns",
    type: "line",
    minzoom: 10,
    layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": [
        "match",
        ["get", "industry"],
        "AI",
        INDUSTRY_COLORS.AI,
        "Technology",
        INDUSTRY_COLORS.Technology,
        "Finance",
        INDUSTRY_COLORS.Finance,
        "Startups",
        INDUSTRY_COLORS.Startups,
        "#d1b58e",
      ],
      "line-width": 1.5,
      "line-opacity": 0.88,
    },
  });
  map.addLayer({
    id: "atlas-flow-line",
    source: "atlas-flow",
    type: "line",
    layout: {
      visibility: "none",
      "line-cap": "round",
      "line-join": "round",
    },
    paint: {
      "line-color": [
        "match",
        ["get", "type"],
        "shared-organizer",
        FLOW_TYPE_COLORS["shared-organizer"],
        "conference-series",
        FLOW_TYPE_COLORS["conference-series"],
        "cross-city-program",
        FLOW_TYPE_COLORS["cross-city-program"],
        "temporal-transition",
        FLOW_TYPE_COLORS["temporal-transition"],
        "#d1b58e",
      ],
      "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1.2, 12, 2.2],
      "line-opacity": 0.64,
    },
  });
  map.addLayer({
    id: "atlas-flow-pulse",
    source: "atlas-flow",
    type: "line",
    layout: {
      visibility: "none",
      "line-cap": "round",
      "line-join": "round",
    },
    paint: {
      "line-gradient": [
        "interpolate",
        ["linear"],
        ["line-progress"],
        0,
        "rgba(255,255,255,0)",
        0.4,
        "rgba(255,240,205,0)",
        0.5,
        "rgba(255,240,205,0.95)",
        0.6,
        "rgba(255,255,255,0)",
        1,
        "rgba(255,255,255,0)",
      ],
      "line-width": 3.4,
      "line-blur": 0.8,
    },
  });
  map.addLayer({
    id: "atlas-network-line",
    source: "atlas-flow",
    type: "line",
    layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": "#f0c98d",
      "line-width": 2.2,
      "line-opacity": 0.72,
      "line-dasharray": [1.5, 1.8],
    },
  });
  map.addLayer({
    id: "atlas-network-nodes",
    source: "atlas-network-events",
    type: "circle",
    layout: { visibility: "none" },
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 5, 14, 8],
      "circle-color": [
        "match",
        ["get", "industry"],
        "AI",
        INDUSTRY_COLORS.AI,
        "Technology",
        INDUSTRY_COLORS.Technology,
        "Finance",
        INDUSTRY_COLORS.Finance,
        "Startups",
        INDUSTRY_COLORS.Startups,
        "#d1b58e",
      ],
      "circle-stroke-color": "#f3efe5",
      "circle-stroke-width": 1.8,
      "circle-opacity": 0.98,
    },
  });
  map.addLayer({
    id: "atlas-city-activity",
    source: "atlas-cities",
    type: "circle",
    maxzoom: 9,
    paint: {
      "circle-radius": [
        "interpolate",
        ["linear"],
        ["get", "count"],
        0,
        11,
        2,
        17,
        5,
        24,
        9,
        32,
      ],
      "circle-color": "#b86f55",
      "circle-opacity": 0.9,
      "circle-stroke-color": "#f7eedf",
      "circle-stroke-width": 1.7,
    },
  });
  map.addLayer({
    id: "atlas-city-label",
    source: "atlas-cities",
    type: "symbol",
    maxzoom: 9,
    layout: {
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Regular"],
      "text-size": 12,
      "text-offset": [0, 2],
      "text-allow-overlap": true,
    },
    paint: {
      "text-color": "#f3efe5",
      "text-halo-color": "#25343a",
      "text-halo-width": 1.5,
    },
  });
  // Keep the contract referenced so layer intentions remain explicit and reusable.
  if (ATLAS_LAYER_CONTRACTS.length !== 7)
    throw new Error("City Atlas layer contracts are incomplete.");
}

function tuneAtlasStyle(
  map: MapLibreMap,
  layers: NonNullable<ReturnType<MapLibreMap["getStyle"]>["layers"]>,
) {
  const paints: Record<string, Record<string, unknown>> = {
    background: { "background-color": "#b8b5ac" },
    water: { "fill-color": "#607782" },
    landuse_residential: { "fill-color": "#c5c0b5", "fill-opacity": 0.72 },
    landuse_park: { "fill-color": "#9aa18f", "fill-opacity": 0.92 },
    landcover_wood: { "fill-color": "#87917f", "fill-opacity": 0.8 },
    building: { "fill-color": "#aaa69d", "fill-outline-color": "#989a98" },
    highway_minor: { "line-color": "#e2ddd2", "line-opacity": 0.92 },
    highway_major_casing: { "line-color": "#9b9a94", "line-opacity": 0.8 },
    highway_major_inner: { "line-color": "#e9e3d8" },
    highway_motorway_casing: { "line-color": "#858c8d" },
    highway_motorway_inner: { "line-color": "#d2c9ba" },
    highway_name_other: {
      "text-color": "#475157",
      "text-halo-color": "#d8d2c7",
    },
  };
  const quiet = new Set([
    "road_oneway",
    "road_oneway_opposite",
    "highway_name_other",
    "highway_name_minor",
    "highway_name_motorway",
    "place_other",
    "place_suburb",
    "place_town",
    "place_hamlet",
    "place_neighborhood",
    "place_neighbourhood",
    "place_village",
    "place_state",
    "place_country_other",
    "place_country_minor",
    "place_country_major",
  ]);
  for (const layer of layers) {
    if (quiet.has(layer.id))
      map.setLayoutProperty(layer.id, "visibility", "none");
    for (const [property, value] of Object.entries(paints[layer.id] ?? {})) {
      try {
        map.setPaintProperty(layer.id, property as never, value as never);
      } catch {
        /* Retain the provider style if a paint property differs. */
      }
    }
  }
}

function eventCollection(
  events: AtlasEvent[],
): FeatureCollection<Point, Record<string, string>> {
  return {
    type: "FeatureCollection",
    features: events.map((event) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: event.venueCoordinates },
      properties: {
        id: event.id,
        cityId: event.cityId,
        title: event.title,
        industry: event.industry,
        illustrativeArea: event.illustrativeArea,
      },
    })),
  };
}

function cityCollection(
  counts: Record<CityId, number>,
): FeatureCollection<Point, Record<string, string | number>> {
  return {
    type: "FeatureCollection",
    features: CITY_CONFIGURATIONS.map((city) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: city.center },
      properties: { id: city.id, name: city.name, count: counts[city.id] ?? 0 },
    })),
  };
}

function motionDuration(duration: number) {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : duration;
}

function colorWithOpacity(hex: string, opacity: number) {
  const value = hex.replace("#", "");
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

function formatDate(value: string, timeZone?: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(value));
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function formatTime(value: string, timeZone?: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(value));
}

function formatDateKeyLabel(dateKey: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone,
  }).format(new Date(`${dateKey}T12:00:00.000Z`));
}

function formatTimelineTick(dateKey: string) {
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  const day = date.getUTCDate();
  return day === 1
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        timeZone: "UTC",
      }).format(date)
    : day.toString();
}
