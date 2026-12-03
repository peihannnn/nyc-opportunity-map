import type {
  ActivityColumn,
  AtlasConnection,
  AtlasEvent,
  CityId,
} from "./types";
import type { Feature, FeatureCollection, Polygon } from "geojson";
import { CITY_BY_ID } from "./cities";

const CITY_IDS: CityId[] = ["nyc", "san-francisco", "las-vegas"];

export interface ActivityCellProperties {
  id: string;
  cityId: CityId;
  industry: AtlasEvent["industry"];
  count: number;
  industryCounts: Partial<Record<AtlasEvent["industry"], number>>;
  center: [number, number];
  eventIds: string[];
}

/**
 * Aggregate sparse demo records into count-labeled spatial cells.
 * This deliberately does not interpolate a continuous density surface.
 */
export function buildActivityCellFeatures(
  events: AtlasEvent[],
  cellSizeMeters: number,
): FeatureCollection<Polygon, ActivityCellProperties> {
  const cells = groupBy(events, (event) => {
    const latitude = CITY_BY_ID[event.cityId].center[1];
    const longitudeScale = 111320 * Math.cos((latitude * Math.PI) / 180);
    const x = event.venueCoordinates[0] * longitudeScale;
    const y = event.venueCoordinates[1] * 110574;
    return [
      event.cityId,
      Math.floor(x / cellSizeMeters),
      Math.floor(y / cellSizeMeters),
    ].join(":");
  });
  const features: Feature<Polygon, ActivityCellProperties>[] = [];
  for (const group of cells.values()) {
    const first = group[0];
    const latitude = CITY_BY_ID[first.cityId].center[1];
    const longitudeScale = 111320 * Math.cos((latitude * Math.PI) / 180);
    const x = first.venueCoordinates[0] * longitudeScale;
    const y = first.venueCoordinates[1] * 110574;
    const gx = Math.floor(x / cellSizeMeters);
    const gy = Math.floor(y / cellSizeMeters);
    const centerX = (gx + 0.5) * cellSizeMeters;
    const centerY = (gy + 0.5) * cellSizeMeters;
    const halfCell = cellSizeMeters / 2;
    const west = (centerX - halfCell) / longitudeScale;
    const east = (centerX + halfCell) / longitudeScale;
    const south = (centerY - halfCell) / 110574;
    const north = (centerY + halfCell) / 110574;
    const polygon = [
      [west, south],
      [east, south],
      [east, north],
      [west, north],
      [west, south],
    ];
    const counts = new Map<AtlasEvent["industry"], number>();
    for (const event of group)
      counts.set(event.industry, (counts.get(event.industry) ?? 0) + 1);
    const industryOrder: AtlasEvent["industry"][] = [
      "AI",
      "Technology",
      "Finance",
      "Startups",
    ];
    const dominantIndustry = industryOrder.reduce((dominant, candidate) =>
      (counts.get(candidate) ?? 0) > (counts.get(dominant) ?? 0)
        ? candidate
        : dominant,
    );
    features.push({
      type: "Feature",
      id: `${first.cityId}-${gx}-${gy}`,
      properties: {
        id: `${first.cityId}-${gx}-${gy}`,
        cityId: first.cityId,
        industry: dominantIndustry,
        count: group.length,
        industryCounts: Object.fromEntries(counts),
        center: [centerX / longitudeScale, centerY / 110574],
        eventIds: group.map((event) => event.id),
      },
      geometry: { type: "Polygon", coordinates: [polygon] },
    });
  }
  return { type: "FeatureCollection", features };
}

/** Convert a screen-space aggregation cell into the ground meters Deck expects. */
export function activityCellSizeMeters(
  cellSizePx: number,
  zoom: number,
  latitude: number,
): number {
  const metersPerPixel =
    (156543.03392 * Math.cos((latitude * Math.PI) / 180)) / 2 ** zoom;
  return Math.max(1, Math.round(cellSizePx * metersPerPixel));
}

/** Builds deterministic links from explicit synthetic organizer, series and date relationships. */
export function buildAtlasConnections(events: AtlasEvent[]): AtlasConnection[] {
  const connections = new Map<string, AtlasConnection>();
  const connect = (
    from: AtlasEvent,
    to: AtlasEvent,
    type: AtlasConnection["type"],
    label: string,
  ) => {
    if (from.id === to.id) return;
    const [first, second] = [from.id, to.id].sort();
    const id = `${first}:${second}:${type}`;
    if (!connections.has(id))
      connections.set(id, {
        id,
        fromEventId: from.id,
        toEventId: to.id,
        type,
        label,
        industry: from.industry,
      });
  };

  for (const group of groupBy(
    events,
    (event) => event.network.organizerId,
  ).values()) {
    const ordered = sortByStart(group);
    for (let index = 0; index + 1 < ordered.length; index += 2)
      connect(
        ordered[index],
        ordered[index + 1],
        "shared-organizer",
        "Shared demo organizer",
      );
  }
  for (const group of groupBy(
    events,
    (event) => event.network.seriesId,
  ).values()) {
    const perCity = groupBy(group, (event) => event.cityId);
    const leads = CITY_IDS.map(
      (cityId) =>
        perCity
          .get(cityId)
          ?.sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0],
    ).filter((event): event is AtlasEvent => Boolean(event));
    for (let index = 0; index + 1 < leads.length; index += 1)
      connect(
        leads[index],
        leads[index + 1],
        leads[index].cityId === leads[index + 1].cityId
          ? "conference-series"
          : "cross-city-program",
        "Related demo conference series",
      );
    for (const cityEvents of perCity.values()) {
      const ordered = sortByStart(cityEvents);
      if (ordered.length > 1)
        connect(
          ordered[0],
          ordered[ordered.length - 1],
          "conference-series",
          "Related demo conference series",
        );
    }
  }
  for (const group of groupBy(
    events,
    (event) => event.network.crossCityProgramId,
  ).values()) {
    const leads = CITY_IDS.map(
      (cityId) =>
        sortByStart(group.filter((event) => event.cityId === cityId))[0],
    ).filter((event): event is AtlasEvent => Boolean(event));
    for (let index = 0; index + 1 < leads.length; index += 1)
      connect(
        leads[index],
        leads[index + 1],
        "cross-city-program",
        "Cross-city demo program",
      );
  }
  const ids = new Set(events.map((event) => event.id));
  return [...connections.values()]
    .filter((link) => ids.has(link.fromEventId) && ids.has(link.toEventId))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Count-preserving spatial aggregation for the Signal Towers layer. */
export function buildActivityColumns(events: AtlasEvent[]): ActivityColumn[] {
  const groups = groupBy(
    events,
    (event) => `${event.cityId}:${event.illustrativeArea}:${event.industry}`,
  );
  const industryIndex = new Map(
    ["AI", "Technology", "Finance", "Startups"].map((name, index) => [
      name,
      index,
    ]),
  );
  return [...groups.values()].map((group) => {
    const first = group[0];
    const center = group.reduce<[number, number]>(
      ([longitude, latitude], event) => [
        longitude + event.venueCoordinates[0] / group.length,
        latitude + event.venueCoordinates[1] / group.length,
      ],
      [0, 0],
    );
    const offset = industryIndex.get(first.industry) ?? 0;
    return {
      id: `${first.cityId}-${first.illustrativeArea}-${first.industry}`,
      cityId: first.cityId,
      area: first.illustrativeArea,
      industry: first.industry,
      count: group.length,
      // Keep data columns below nearby building height while retaining a
      // legible count scale. The square-root curve avoids dramatic towers.
      heightMeters: Math.min(78, 26 + Math.sqrt(group.length) * 24),
      position: [
        center[0] + (offset % 2 === 0 ? -1 : 1) * 0.00038,
        center[1] + (offset < 2 ? -1 : 1) * 0.00032,
      ],
      eventIds: group.map((event) => event.id),
    };
  });
}

/** Keep only explicit links whose two records survive the current filters. */
export function filterAtlasConnections(
  links: AtlasConnection[],
  visibleEvents: AtlasEvent[],
  cityId: CityId,
  compareCities: boolean,
): AtlasConnection[] {
  const byId = new Map(visibleEvents.map((event) => [event.id, event]));
  return links.filter((link) => {
    const from = byId.get(link.fromEventId);
    const to = byId.get(link.toEventId);
    return Boolean(
      from &&
      to &&
      (compareCities || (from.cityId === cityId && to.cityId === cityId)),
    );
  });
}

/** Deterministic directional particles that travel only along explicit relationships. */
export function buildFlowParticles(
  events: AtlasEvent[],
  connections: AtlasConnection[],
  phase: number,
) {
  const byId = new Map(events.map((event) => [event.id, event]));
  return connections.flatMap((connection) => {
    const from = byId.get(connection.fromEventId);
    const to = byId.get(connection.toEventId);
    if (!from || !to) return [];
    const t = (((phase + (hash(connection.id) % 1000) / 1000) % 1) + 1) % 1;
    return [
      {
        id: connection.id,
        industry: connection.industry,
        position: [
          from.venueCoordinates[0] +
            (to.venueCoordinates[0] - from.venueCoordinates[0]) * t,
          from.venueCoordinates[1] +
            (to.venueCoordinates[1] - from.venueCoordinates[1]) * t,
        ] as [number, number],
      },
    ];
  });
}

function hash(value: string) {
  let result = 0;
  for (const char of value) result = (result * 31 + char.charCodeAt(0)) >>> 0;
  return result;
}
function groupBy<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const value = key(item);
    groups.set(value, [...(groups.get(value) ?? []), item]);
  }
  return groups;
}
function sortByStart(events: AtlasEvent[]) {
  return [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
