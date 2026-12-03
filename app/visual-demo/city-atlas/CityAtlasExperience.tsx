"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import "../living-nyc/living-nyc.css";
import "./city-atlas.css";

import Link from "next/link";
import type { CSSProperties } from "react";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import type { FeatureCollection, Point } from "geojson";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { buildAtlasDemoEvents } from "./fixtures";
import { CITY_CONFIGURATIONS, CITY_BY_ID } from "./cities";
import { ATLAS_LAYER_CONTRACTS } from "./layers";
import { atlasViewReducer, INITIAL_ATLAS_VIEW_STATE } from "./atlas-state";
import {
  buildActivityCellFeatures,
  buildAtlasConnections,
  buildActivityColumns,
  buildFlowParticles,
  activityCellSizeMeters as getActivityCellSizeMeters,
  filterAtlasConnections,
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
} as const;

type DeckOverlayLike = { setProps: (props: { layers: unknown[] }) => void };
type DeckModules = {
  Overlay: new (props: {
    interleaved: boolean;
    layers: unknown[];
  }) => DeckOverlayLike;
  ArcLayer: new (props: Record<string, unknown>) => unknown;
  ColumnLayer: new (props: Record<string, unknown>) => unknown;
  ScatterplotLayer: new (props: Record<string, unknown>) => unknown;
  TextLayer: new (props: Record<string, unknown>) => unknown;
};

export default function CityAtlasExperience() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const deckOverlayRef = useRef<DeckOverlayLike | null>(null);
  const deckModulesRef = useRef<DeckModules | null>(null);
  const [view, dispatch] = useReducer(
    atlasViewReducer,
    INITIAL_ATLAS_VIEW_STATE,
  );
  const {
    cityId: selectedCity,
    compare: showComparison,
    industry,
    rangeDays: windowDays,
    selectedDate: selectedDateKey,
    mode,
    selectedEvent,
    selectedHotspot,
    playing: isPlaying,
    mobileSheet,
    filtersOpen,
    explored,
  } = view;
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flowPhase, setFlowPhase] = useState(0);
  const [zoomBand, setZoomBand] = useState(12);
  const [pulseOpen, setPulseOpen] = useState(true);
  const [cameraLoading, setCameraLoading] = useState(true);
  const [cameraLoadTimedOut, setCameraLoadTimedOut] = useState(false);
  const [now] = useState(() => new Date());
  const events = useMemo(() => buildAtlasDemoEvents(now), [now]);
  const currentCity = showComparison ? null : CITY_BY_ID[selectedCity];
  const timelineTimeZone = currentCity?.timeZone;
  const timelineDisplayTimeZone = timelineTimeZone ?? CITY_BY_ID.nyc.timeZone;
  const timelineStartDate = dateKeyInZone(now, timelineDisplayTimeZone);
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
  const selectedDayEvents = useMemo(
    () =>
      selectedDateKey
        ? filterEventsForDate(rangeEvents, selectedDateKey, timelineTimeZone)
        : rangeEvents,
    [rangeEvents, selectedDateKey, timelineTimeZone],
  );
  const visibleEvents = selectedDayEvents;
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
            dateKeyInZone(from.startsAt, from.timeZone) === selectedDateKey) ||
          (to && dateKeyInZone(to.startsAt, to.timeZone) === selectedDateKey)
        );
      });
    }
    return connections;
  }, [connections, rangeEvents, selectedDateKey, selectedEvent]);
  const visibleFlowConnections = useMemo(() => {
    return filterAtlasConnections(
      displayedConnections,
      visibleEvents,
      selectedCity,
      showComparison,
    );
  }, [displayedConnections, selectedCity, showComparison, visibleEvents]);
  const columnData = useMemo(
    () => buildActivityColumns(visibleEvents),
    [visibleEvents],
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
      dispatch({
        type: "date/select",
        date: timelineDays[nextIndex].dateKey,
        playback: true,
      });
    }, 1150);
    return () => window.clearInterval(interval);
  }, [isPlaying, selectedDateKey, timelineDays]);

  useEffect(() => {
    let disposed = false;
    let map: MapLibreMap | null = null;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let attributionFrame: number | undefined;
    let collapseMobileAttribution: (() => void) | undefined;
    setReady(false);
    setError(null);
    void Promise.all([
      import("maplibre-gl"),
      import("@deck.gl/maplibre"),
      import("@deck.gl/layers"),
    ])
      .then(
        ([
          {
            Map,
            NavigationControl,
            AttributionControl,
            setWorkerUrl,
            getVersion,
          },
          { MapLibreOverlay },
          { ArcLayer, ColumnLayer, ScatterplotLayer, TextLayer },
        ]) => {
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
            canvasContextAttributes: { antialias: true },
          });
          mapRef.current = map;
          map.setMissingStyleImageResolver(async (id) => {
            if (id !== "wood-pattern" && id !== "circle-11") return;
            if (!map || map.hasImage(id)) return;
            map.addImage(id, createFallbackStyleImage(id), { pixelRatio: 2 });
          });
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
          collapseMobileAttribution = () => {
            if (disposed || window.innerWidth > 767) return;
            const attribution = mapContainer.current?.querySelector(
              ".maplibregl-ctrl-attrib",
            ) as HTMLDetailsElement | null;
            if (attribution) {
              attribution.open = false;
              attribution.classList.remove("maplibregl-compact-show");
            }
          };
          window.addEventListener("resize", collapseMobileAttribution);
          attributionFrame = requestAnimationFrame(collapseMobileAttribution);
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
            try {
              addAtlasLayers(map, events);
              const Overlay =
                MapLibreOverlay as unknown as DeckModules["Overlay"];
              deckModulesRef.current = {
                Overlay,
                ArcLayer: ArcLayer as unknown as DeckModules["ArcLayer"],
                ColumnLayer:
                  ColumnLayer as unknown as DeckModules["ColumnLayer"],
                ScatterplotLayer:
                  ScatterplotLayer as unknown as DeckModules["ScatterplotLayer"],
                TextLayer: TextLayer as unknown as DeckModules["TextLayer"],
              };
              // Keep spatial marks in Deck's transparent overlay canvas so
              // low-elevation data remains visible above extruded basemap
              // buildings at the city camera scale.
              const overlay = new Overlay({ interleaved: false, layers: [] });
              map.addControl(overlay as never);
              deckOverlayRef.current = overlay;
              setZoomBand(map.getZoom());
              setReady(true);
              setError(null);
            } catch (layerError) {
              console.error(
                "City Atlas optional layer setup failed:",
                layerError,
              );
              setError(
                "The city basemap loaded, but its activity layers could not initialize. Retry the map.",
              );
            }
          });
          map.on("click", "atlas-city-activity", (event) => {
            const id = event.features?.[0]?.properties?.id as
              CityId | undefined;
            if (id) {
              dispatch({ type: "city/select", cityId: id });
            }
          });
          map.on("click", "atlas-event-points", (event) => {
            const eventId = event.features?.[0]?.properties?.eventId as
              string | undefined;
            const selected = events.find((item) => item.id === eventId);
            if (selected)
              dispatch({
                type: "event/select",
                event: selected,
                date: dateKeyInZone(selected.startsAt, selected.timeZone),
              });
          });
          map.on("zoomend", () => setZoomBand(map?.getZoom() ?? 12));
          for (const layerId of ["atlas-city-activity", "atlas-event-points"]) {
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
      if (attributionFrame) cancelAnimationFrame(attributionFrame);
      if (collapseMobileAttribution)
        window.removeEventListener("resize", collapseMobileAttribution);
      map?.remove();
      deckOverlayRef.current = null;
      deckModulesRef.current = null;
      mapRef.current = null;
    };
    // The initial source is refreshed once the map has loaded and on filter changes below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const cityFeatures = cityCollection(counts);
    (map.getSource("atlas-cities") as GeoJSONSource | undefined)?.setData(
      cityFeatures,
    );
  }, [counts, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const points = showComparison
      ? []
      : visibleEvents.filter((event) => event.cityId === selectedCity);
    (map.getSource("atlas-event-points") as GeoJSONSource | undefined)?.setData(
      eventPointCollection(points, selectedEvent?.id ?? null),
    );
  }, [ready, selectedCity, selectedEvent, showComparison, visibleEvents]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    setCameraLoading(true);
    setCameraLoadTimedOut(false);
    const settle = () => {
      clearTimeout(fallback);
      setCameraLoading(false);
      setCameraLoadTimedOut(false);
    };
    const fallback = setTimeout(() => {
      setCameraLoading(false);
      setCameraLoadTimedOut(true);
    }, 7000);
    map.once("idle", settle);
    if (!(showComparison && selectedHotspot)) {
      const selectedCoordinates =
        selectedEvent?.venueCoordinates ??
        selectedHotspot?.coordinates ??
        currentCity?.center;
      if (!showComparison && selectedCoordinates) {
        map.flyTo({
          center: selectedCoordinates,
          zoom: selectedEvent || selectedHotspot ? 14.2 : currentCity!.cityZoom,
          pitch: selectedEvent ? 64 : 61,
          bearing: -14,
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
    }
    return () => {
      map.off("idle", settle);
      clearTimeout(fallback);
    };
  }, [currentCity, ready, selectedEvent, selectedHotspot, showComparison]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const id of [
      "atlas-event-density",
      "atlas-heatmap-hit-target",
      "atlas-event-point",
      "atlas-event-halo",
      "atlas-event-clusters",
      "atlas-event-cluster-count",
      "atlas-flow-line",
      "atlas-flow-pulse",
      "atlas-activity-columns",
      "atlas-column-outline",
      "atlas-network-line",
      "atlas-network-nodes",
    ]) {
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", "none");
    }
  }, [mode, ready]);

  useEffect(() => {
    const overlay = deckOverlayRef.current;
    const modules = deckModulesRef.current;
    const map = mapRef.current;
    if (!overlay || !modules || !map || !ready) return;
    const color = (
      hex: string,
      alpha = 190,
    ): [number, number, number, number] => [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
      alpha,
    ];
    const scoped = showComparison
      ? []
      : visibleEvents.filter((event) => event.cityId === selectedCity);
    const layers: unknown[] = [];
    if (mode === "contours" && scoped.length) {
      // The 24-record NYC fixture is too sparse for a credible continuous
      // surface. Use count-labeled aggregation cells at a neighborhood scale.
      const cellSizePx = zoomBand > 14 ? 42 : zoomBand > 12 ? 50 : 58;
      const cellSizeMeters = getActivityCellSizeMeters(
        cellSizePx,
        map.getZoom(),
        map.getCenter().lat,
      );
      const cells = buildActivityCellFeatures(scoped, cellSizeMeters).features;
      if (cells.length) {
        const selectCell = (
          cell: (typeof cells)[number],
          coordinate?: [number, number],
        ) => {
          const eventIds = cell.properties.eventIds;
          const nearest = coordinate
            ? scoped
                .filter((event) => eventIds.includes(event.id))
                .map((event) => ({
                  event,
                  screen: map.project(event.venueCoordinates),
                }))
                .map(({ event, screen }) => ({
                  event,
                  distance: Math.hypot(
                    screen.x - map.project(coordinate).x,
                    screen.y - map.project(coordinate).y,
                  ),
                }))
                .sort((a, b) => a.distance - b.distance)[0]
            : undefined;
          // The Deck surface is above MapLibre's marker layer. Route clicks
          // close to a marker to that event, preserving direct marker selection.
          if (nearest && nearest.distance < 20) {
            dispatch({
              type: "event/select",
              event: nearest.event,
              date: dateKeyInZone(
                nearest.event.startsAt,
                nearest.event.timeZone,
              ),
            });
            return;
          }
          dispatch({
            type: "hotspot/select",
            hotspot: {
              coordinates: coordinate ?? cell.properties.center,
              eventIds,
            },
          });
        };
        layers.push(
          new modules.ScatterplotLayer({
            id: "atlas-density-contours",
            data: cells,
            getPosition: (feature: (typeof cells)[number]) =>
              feature.properties.center,
            getRadius: (feature: (typeof cells)[number]) =>
              11 * Math.sqrt(feature.properties.count),
            radiusUnits: "pixels",
            radiusMinPixels: 11,
            radiusMaxPixels: 25,
            getFillColor: (feature: (typeof cells)[number]) =>
              color(INDUSTRY_COLORS[feature.properties.industry], 105),
            getLineColor: [239, 230, 211, 245],
            lineWidthMinPixels: 2,
            filled: true,
            stroked: true,
            pickable: true,
            autoHighlight: true,
            highlightColor: [243, 239, 229, 95],
            onClick: (info: {
              object?: (typeof cells)[number];
              coordinate?: [number, number];
            }) => {
              if (info.object) selectCell(info.object, info.coordinate);
            },
          }),
        );
      }
    }
    if (mode === "flow" && visibleFlowConnections.length) {
      const byId = new Map(visibleEvents.map((event) => [event.id, event]));
      const links = visibleFlowConnections.flatMap((link) => {
        const source = byId.get(link.fromEventId);
        const target = byId.get(link.toEventId);
        return source && target ? [{ ...link, source, target }] : [];
      });
      layers.push(
        new modules.ArcLayer({
          id: "atlas-geographic-flow",
          data: links,
          getSourcePosition: (link: { source: AtlasEvent }) =>
            link.source.venueCoordinates,
          getTargetPosition: (link: { target: AtlasEvent }) =>
            link.target.venueCoordinates,
          getSourceColor: (link: { type: keyof typeof FLOW_TYPE_COLORS }) =>
            color(FLOW_TYPE_COLORS[link.type], 205),
          getTargetColor: (link: { type: keyof typeof FLOW_TYPE_COLORS }) =>
            color(FLOW_TYPE_COLORS[link.type], 235),
          getWidth: 1.6,
          getHeight: (link: { source: AtlasEvent; target: AtlasEvent }) =>
            link.source.cityId === link.target.cityId ? 0.15 : 0.2,
          widthUnits: "pixels",
          widthMinPixels: 0.8,
          widthMaxPixels: 2,
          numSegments: 40,
          greatCircle: true,
          antialiasing: true,
          pickable: true,
          onClick: (info: { object?: { source: AtlasEvent } }) => {
            const event = info.object?.source;
            if (event) {
              dispatch({
                type: "event/select",
                event,
                date: dateKeyInZone(event.startsAt, event.timeZone),
              });
            }
          },
        }),
      );
      const endpoints = new Map<string, AtlasEvent>();
      for (const link of links) {
        endpoints.set(link.source.id, link.source);
        endpoints.set(link.target.id, link.target);
      }
      layers.push(
        new modules.ScatterplotLayer({
          id: "atlas-flow-endpoints",
          data: [...endpoints.values()],
          getPosition: (event: AtlasEvent) => event.venueCoordinates,
          getRadius: 38,
          radiusUnits: "meters",
          stroked: true,
          getFillColor: (event: AtlasEvent) =>
            color(INDUSTRY_COLORS[event.industry], 225),
          getLineColor: [243, 239, 229, 235],
          lineWidthMinPixels: 1.35,
          pickable: true,
          autoHighlight: true,
          highlightColor: [243, 239, 229, 80],
          onClick: (info: { object?: AtlasEvent }) => {
            if (info.object) {
              dispatch({
                type: "event/select",
                event: info.object,
                date: dateKeyInZone(info.object.startsAt, info.object.timeZone),
              });
            }
          },
        }),
      );
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const particles = buildFlowParticles(
          visibleEvents,
          visibleFlowConnections,
          flowPhase,
        );
        layers.push(
          new modules.ScatterplotLayer({
            id: "atlas-flow-direction",
            data: particles,
            getPosition: (point: { position: [number, number] }) =>
              point.position,
            getRadius: 3.2,
            radiusUnits: "pixels",
            getFillColor: (point: { industry: Industry }) =>
              color(INDUSTRY_COLORS[point.industry]),
            stroked: true,
            getLineColor: [236, 225, 205, 125],
            lineWidthMinPixels: 0.6,
            pickable: false,
          }),
        );
      }
    }
    if (mode === "towers" && columnData.length) {
      const towers = columnData.filter(
        (column) => showComparison || column.cityId === selectedCity,
      );
      layers.push(
        new modules.ColumnLayer({
          id: "atlas-signal-towers",
          data: towers,
          getPosition: (column: (typeof towers)[number]) => column.position,
          getElevation: (column: (typeof towers)[number]) =>
            column.heightMeters,
          elevationScale: 1,
          radius: zoomBand > 14 ? 66 : 94,
          diskResolution: 8,
          coverage: 0.46,
          extruded: true,
          wireframe: false,
          getFillColor: (column: (typeof towers)[number]) =>
            color(INDUSTRY_COLORS[column.industry], 175),
          getLineColor: [236, 225, 205, 130],
          lineWidthMinPixels: 0.6,
          pickable: true,
          autoHighlight: true,
          highlightColor: [245, 224, 185, 90],
          onClick: (info: { object?: (typeof towers)[number] }) => {
            const column = info.object;
            if (column) {
              dispatch({
                type: "hotspot/select",
                hotspot: {
                  coordinates: column.position,
                  eventIds: column.eventIds,
                },
              });
              map.easeTo({
                center: column.position,
                zoom: Math.max(map.getZoom(), 13.3),
                duration: motionDuration(850),
              });
            }
          },
        }),
      );
      layers.push(
        new modules.TextLayer({
          id: "atlas-tower-count-labels",
          data: towers,
          getPosition: (column: (typeof towers)[number]) => [
            column.position[0],
            column.position[1],
            column.heightMeters + 7,
          ],
          getText: (column: (typeof towers)[number]) => String(column.count),
          getSize: 11,
          sizeUnits: "pixels",
          getColor: [248, 243, 231, 245],
          fontSettings: { sdf: true },
          getOutlineColor: [16, 24, 32, 230],
          outlineWidth: 2,
          fontFamily: "Arial, sans-serif",
          fontWeight: 600,
          billboard: true,
          pickable: true,
          characterSet: "0123456789",
          onClick: (info: { object?: (typeof towers)[number] }) => {
            const column = info.object;
            if (column) {
              dispatch({
                type: "hotspot/select",
                hotspot: {
                  coordinates: column.position,
                  eventIds: column.eventIds,
                },
              });
            }
          },
        }),
      );
    }
    const point =
      selectedEvent?.venueCoordinates ?? selectedHotspot?.coordinates;
    if (point)
      layers.push(
        new modules.ScatterplotLayer({
          id: "atlas-selection-ring",
          data: [{ position: point }],
          getPosition: (item: { position: [number, number] }) => item.position,
          getRadius: 56,
          radiusUnits: "meters",
          stroked: true,
          filled: false,
          getLineColor: [247, 220, 171, 235],
          lineWidthMinPixels: 2,
          pickable: false,
        }),
      );
    overlay.setProps({ layers });
  }, [
    columnData,
    flowPhase,
    industry,
    mode,
    rangeEvents,
    ready,
    selectedCity,
    selectedEvent,
    selectedHotspot,
    showComparison,
    visibleEvents,
    visibleFlowConnections,
    zoomBand,
  ]);

  useEffect(() => {
    if (
      mode !== "flow" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = window.setInterval(
      () => setFlowPhase((phase) => (phase + 0.025) % 1),
      90,
    );
    return () => window.clearInterval(timer);
  }, [mode]);

  const chooseCity = useCallback((cityId: CityId) => {
    dispatch({ type: "city/select", cityId });
  }, []);
  const chooseEvent = useCallback((event: AtlasEvent) => {
    dispatch({
      type: "event/select",
      event,
      date: dateKeyInZone(event.startsAt, event.timeZone),
    });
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
  const densityRecordCount = scopedDensityCount(
    visibleEvents,
    selectedCity,
    showComparison,
    industry,
  );
  const densityCellCount = useMemo(() => {
    if (showComparison) return 0;
    const scoped = visibleEvents.filter(
      (event) => event.cityId === selectedCity,
    );
    if (!scoped.length) return 0;
    const cellSizePx = zoomBand > 14 ? 42 : zoomBand > 12 ? 50 : 58;
    const cellSizeMeters = getActivityCellSizeMeters(
      cellSizePx,
      zoomBand,
      CITY_BY_ID[selectedCity].center[1],
    );
    return buildActivityCellFeatures(scoped, cellSizeMeters).features.length;
  }, [showComparison, visibleEvents, selectedCity, zoomBand]);
  const visibleTowerCount = columnData.filter(
    (column) => showComparison || column.cityId === selectedCity,
  ).length;
  const contourCellSizePx = zoomBand > 14 ? 42 : zoomBand > 12 ? 50 : 58;
  const contourCellMeters = getActivityCellSizeMeters(
    contourCellSizePx,
    zoomBand,
    CITY_BY_ID[selectedCity].center[1],
  );

  useEffect(() => {
    if (
      selectedEvent &&
      !visibleEvents.some((event) => event.id === selectedEvent.id)
    ) {
      dispatch({ type: "event/clear" });
    }
  }, [selectedEvent, visibleEvents]);

  return (
    <main
      className="living-nyc city-atlas"
      data-filters-open={filtersOpen}
      data-mobile-sheet={mobileSheet}
    >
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
        <span className="atlas-mobile-city">
          {showComparison ? "Compare cities" : CITY_BY_ID[selectedCity].name}
        </span>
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
            dispatch({ type: "comparison/set", enabled: true });
          }}
        >
          <span>Compare Cities</span>
          <span className="atlas-compare-short">Compare</span>
        </button>
      </nav>

      <nav className="atlas-mobile-tabs" aria-label="Mobile atlas panels">
        {(["pulse", "results", "details"] as const).map((sheet) => (
          <button
            key={sheet}
            type="button"
            aria-pressed={mobileSheet === sheet}
            onClick={() => dispatch({ type: "mobile-sheet/set", sheet })}
          >
            {sheet === "pulse"
              ? "Pulse"
              : sheet === "results"
                ? `Results · ${pulseEvents.length}`
                : selectedEvent
                  ? "Event"
                  : "Details"}
          </button>
        ))}
      </nav>

      <section
        className={`pulse-rail atlas-pulse atlas-sheet-${mobileSheet}`}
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
        className={`map-caption atlas-caption ${explored ? "is-exploring" : ""}`}
        aria-label="Event activity filters"
      >
        <div className="atlas-mobile-filter-row">
          <span>{currentCity?.region ?? "THREE CITY ATLAS"} · DEMO</span>
          <small>
            {error
              ? "MAP UNAVAILABLE"
              : cameraLoading
                ? "TILES SETTLING"
                : cameraLoadTimedOut
                  ? "MAP PARTIALLY LOADED"
                  : ready
                    ? "MAP READY"
                    : "LOADING MAP"}
          </small>
          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => dispatch({ type: "filters/toggle" })}
          >
            {filtersOpen ? "Close filters" : "Filters"}
          </button>
        </div>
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
                dispatch({
                  type: "industry/set",
                  industry: event.target.value as Industry | "All industries",
                });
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
                  dispatch({ type: "range/set", days });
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
              onChange={(event) =>
                dispatch({
                  type: "mode/set",
                  mode: event.target.value as ActivityMode,
                })
              }
            >
              <option value="contours">Activity Cells</option>
              <option value="flow">Geographic Flow</option>
              <option value="towers">Signal Towers</option>
            </select>
          </label>
          <div
            className="atlas-legend"
            aria-label={
              mode === "flow"
                ? "Connection type legend"
                : "Industry colors and map legend"
            }
          >
            {mode === "flow" ? (
              <>
                {Object.entries(FLOW_TYPE_COLORS).map(([type, color]) => (
                  <span key={type}>
                    <i style={{ "--industry-color": color } as CSSProperties} />
                    {type.replaceAll("-", " ")}
                  </span>
                ))}
              </>
            ) : (
              (industry === "All industries" ? INDUSTRIES : [industry]).map(
                (item) => (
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
                ),
              )
            )}
            {mode === "contours" && (
              <div
                className="atlas-contour-key"
                aria-label="Larger circles represent more matching synthetic event records per aggregation cell"
              >
                <span>RECORDS / CELL</span>
                <i>1</i>
                <i>2</i>
                <i>3+</i>
              </div>
            )}
            <small>
              {mode === "contours"
                ? `Circle area scales with matching demo records in ≈${contourCellMeters} m cells · color shows the dominant industry · no continuous surface inferred`
                : mode === "flow"
                  ? "Explicit demo links only · no people or capital movement"
                  : "Tower height represents matching event count · no city score"}
            </small>
          </div>
          <small className="atlas-mode-summary" aria-live="polite">
            {mode === "contours"
              ? `${densityRecordCount} matching demo records in ${densityCellCount} spatial cells. Circle area scales with cell count; click a mark to inspect records or select a nearby event.`
              : mode === "flow"
                ? `${visibleFlowConnections.length} explicit demo links · click a path or endpoint to inspect connected records.`
                : `${visibleTowerCount} count columns · ${visibleEvents.length} matching demo records represented. Click a column or number to inspect its records.`}
          </small>
          {mode === "contours" && densityRecordCount === 0 && (
            <small className="atlas-density-state">
              No matching demo records in this date window. Event markers and
              cells appear when the filters include records.
            </small>
          )}
          {mode === "flow" && visibleFlowConnections.length === 0 && (
            <small className="atlas-density-state">
              No explicit relationships match this city, industry, and selected
              date. No connections are inferred.
            </small>
          )}
          {mode === "towers" && visibleTowerCount === 0 && (
            <small className="atlas-density-state">
              No matching events in this selection. Change the industry, date,
              or time range to explore the demo records.
            </small>
          )}
        </div>
        <div className="caption-footer">
          <span>
            {visibleEvents.length.toString().padStart(2, "0")} DEMO EVENTS
          </span>
          <span>
            {ready
              ? cameraLoading
                ? "MAP TILES SETTLING"
                : cameraLoadTimedOut
                  ? "MAP PARTIALLY LOADED"
                  : "CITY MAP READY"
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
        className={`signal-detail atlas-detail atlas-sheet-${mobileSheet}`}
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
                onClick={() =>
                  dispatch({ type: "hotspot/select", hotspot: null })
                }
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
                    .map((date) =>
                      formatDateKeyLabel(date, timelineDisplayTimeZone),
                    )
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
              {hotspotEvents?.map((event) => (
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
                onClick={() => dispatch({ type: "event/clear" })}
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
                  relatedNetworkEvents.map((event) => (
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
            <div className="atlas-demo-affordance">
              Demo only · registration is unavailable
            </div>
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
                            `${formatDateKeyLabel(day.dateKey, timelineDisplayTimeZone)} (${day.eventCount})`,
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
                onClick={() =>
                  dispatch({ type: "comparison/set", enabled: false })
                }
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
                <span>
                  {city.id === "nyc" ? "New York" : city.name}
                  <small>
                    {getUniqueOrganizerCount(
                      rangeEvents.filter((item) => item.cityId === city.id),
                    )}{" "}
                    organizers ·{" "}
                    {INDUSTRIES.map(
                      (name) =>
                        `${name.slice(0, 2)} ${rangeEvents.filter((event) => event.cityId === city.id && event.industry === name).length}`,
                    ).join(" · ")}
                  </small>
                </span>
                <strong>
                  {rangeEvents
                    .filter((event) => event.cityId === city.id)
                    .length.toString()
                    .padStart(2, "0")}
                </strong>
              </button>
            ))}
            <div className="detail-kind">
              Synthetic activity volume<span>·</span> No city score
            </div>
          </>
        )}
      </section>

      {(currentCity || showComparison) && (
        <section
          className={`signal-list atlas-event-list atlas-sheet-${mobileSheet}`}
          aria-label="Events in this city"
        >
          <div className="list-head">
            <span>
              {selectedHotspot
                ? "IN THIS HOTSPOT"
                : showComparison
                  ? "ACROSS CITIES"
                  : "IN THIS VIEW"}
            </span>
            <span>{pulseEvents.length} EVENTS</span>
          </div>
          {pulseEvents.slice(0, 8).map((event, index) => (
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
          {!pulseEvents.length && (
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
                ? formatDateKeyLabel(selectedDateKey, timelineDisplayTimeZone)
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
              onClick={() =>
                dispatch({ type: "playback/set", playing: !isPlaying })
              }
            >
              {isPlaying ? "Ⅱ" : "▶"}
            </button>
            <button
              type="button"
              aria-label="Reset timeline to all dates"
              onClick={() => {
                dispatch({ type: "timeline/reset" });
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
                  aria-label={`${formatDateKeyLabel(day.dateKey, timelineDisplayTimeZone)}, ${day.eventCount} synthetic events`}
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
                    dispatch({ type: "date/select", date: day.dateKey });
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
                    dispatch({
                      type: "date/select",
                      date: timelineDays[nextIndex].dateKey,
                    });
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
        minzoom: 11.2,
        paint: {
          "fill-extrusion-color": [
            "interpolate",
            ["linear"],
            ["to-number", ["get", "render_height"], 0],
            0,
            "#777f82",
            18,
            "#aaa79e",
            90,
            "#c9c3b7",
            300,
            "#ded5c6",
          ],
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 12],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.98,
          "fill-extrusion-vertical-gradient": true,
        },
      },
      firstLabel,
    );
  }
  const counts = Object.fromEntries(
    CITY_CONFIGURATIONS.map((city) => [
      city.id,
      events.filter((event) => event.cityId === city.id).length,
    ]),
  ) as Record<CityId, number>;
  map.addSource("atlas-cities", {
    type: "geojson",
    data: cityCollection(counts),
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
        10,
        2,
        15,
        5,
        21,
        9,
        27,
      ],
      "circle-color": "#b86f55",
      "circle-opacity": 0.9,
      "circle-stroke-color": "#f7eedf",
      "circle-stroke-width": 1.5,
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
      "text-offset": [0, 1.8],
      "text-allow-overlap": true,
    },
    paint: {
      "text-color": "#f3efe5",
      "text-halo-color": "#25343a",
      "text-halo-width": 1.5,
    },
  });
  map.addSource("atlas-event-points", {
    type: "geojson",
    data: eventPointCollection(events, null),
  });
  map.addLayer(
    {
      id: "atlas-event-points",
      source: "atlas-event-points",
      type: "circle",
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          10,
          ["case", ["get", "selected"], 7, 3.5],
          15,
          ["case", ["get", "selected"], 9, 6],
        ],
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
          "#f3efe5",
        ],
        "circle-opacity": 0.96,
        "circle-stroke-color": [
          "case",
          ["get", "selected"],
          "#f1c789",
          "#f3efe5",
        ],
        "circle-stroke-width": ["case", ["get", "selected"], 2.5, 1.2],
      },
    },
    firstLabel,
  );
  if (ATLAS_LAYER_CONTRACTS.length !== 4)
    throw new Error("City Atlas layer contracts are incomplete.");
}

function eventPointCollection(
  events: AtlasEvent[],
  selectedEventId: string | null,
) {
  return {
    type: "FeatureCollection" as const,
    features: events.map((event) => ({
      type: "Feature" as const,
      id: event.id,
      properties: {
        eventId: event.id,
        industry: event.industry,
        selected: event.id === selectedEventId,
      },
      geometry: {
        type: "Point" as const,
        coordinates: event.venueCoordinates,
      },
    })),
  };
}

function createFallbackStyleImage(id: string): ImageData {
  const size = id === "circle-11" ? 22 : 16;
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4;
      if (id === "circle-11") {
        const distance = Math.hypot(x - (size - 1) / 2, y - (size - 1) / 2);
        const alpha = distance < 8.2 ? 210 : distance < 9.2 ? 155 : 0;
        pixels.set([231, 224, 207, alpha], offset);
      } else {
        const grain = (x + y * 2) % 7 < 2;
        pixels.set(grain ? [178, 163, 140, 52] : [191, 181, 163, 27], offset);
      }
    }
  }
  return new ImageData(pixels, size, size);
}

function scopedDensityCount(
  events: AtlasEvent[],
  cityId: CityId,
  comparing: boolean,
  selectedIndustry: Industry | "All industries",
) {
  return events.filter(
    (event) =>
      (comparing || event.cityId === cityId) &&
      (selectedIndustry === "All industries" ||
        event.industry === selectedIndustry),
  ).length;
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
    if (
      quiet.has(layer.id) ||
      (layer.type === "symbol" &&
        /highway_name|road_name|poi|address|housenumber|water_name/i.test(
          layer.id,
        ))
    )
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
