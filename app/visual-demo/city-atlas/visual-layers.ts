import type {
  Feature,
  FeatureCollection,
  LineString,
  Polygon,
  Point,
} from "geojson";
import type { AtlasConnection, AtlasEvent, CityId } from "./types";

const CITY_IDS: CityId[] = ["nyc", "san-francisco", "las-vegas"];

/** Builds only source-backed synthetic program, organizer, and date relationships. */
export function buildAtlasConnections(events: AtlasEvent[]): AtlasConnection[] {
  const eventById = new Map(events.map((event) => [event.id, event]));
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
    if (connections.has(id)) return;
    connections.set(id, {
      id,
      fromEventId: from.id,
      toEventId: to.id,
      type,
      label,
      industry: from.industry,
    });
  };

  const organizers = groupBy(events, (event) => event.network.organizerId);
  for (const group of organizers.values()) {
    const ordered = sortByStart(group);
    for (let index = 0; index + 1 < ordered.length; index += 2) {
      connect(
        ordered[index],
        ordered[index + 1],
        "shared-organizer",
        "Shared demo organizer",
      );
    }
  }

  const series = groupBy(events, (event) => event.network.seriesId);
  for (const group of series.values()) {
    const perCity = groupBy(group, (event) => event.cityId);
    const cityLeads = CITY_IDS.map((cityId) => {
      const cityEvents = perCity.get(cityId);
      return cityEvents ? sortByStart(cityEvents)[0] : undefined;
    }).filter((event): event is AtlasEvent => Boolean(event));
    for (let index = 0; index + 1 < cityLeads.length; index += 1) {
      const from = cityLeads[index];
      const to = cityLeads[index + 1];
      connect(
        from,
        to,
        from.cityId === to.cityId ? "conference-series" : "cross-city-program",
        from.cityId === to.cityId
          ? "Related demo conference series"
          : "Cross-city demo program",
      );
    }
    for (const cityEvents of perCity.values()) {
      const ordered = sortByStart(cityEvents);
      if (ordered.length > 1) {
        connect(
          ordered[0],
          ordered[ordered.length - 1],
          "conference-series",
          "Related demo conference series",
        );
      }
    }
  }

  const programGroups = groupBy(
    events,
    (event) => event.network.crossCityProgramId,
  );
  for (const group of programGroups.values()) {
    const leads = CITY_IDS.map(
      (cityId) =>
        sortByStart(group.filter((event) => event.cityId === cityId))[0],
    ).filter((event): event is AtlasEvent => Boolean(event));
    for (let index = 0; index + 1 < leads.length; index += 1) {
      connect(
        leads[index],
        leads[index + 1],
        "cross-city-program",
        "Cross-city demo program",
      );
    }
  }

  const temporalGroups = groupBy(
    events,
    (event) => `${event.cityId}:${event.industry}`,
  );
  for (const group of temporalGroups.values()) {
    const ordered = sortByStart(group);
    for (let index = 0; index + 1 < ordered.length; index += 4) {
      connect(
        ordered[index],
        ordered[index + 1],
        "temporal-transition",
        "Next event in demo activity sequence",
      );
    }
  }

  return [...connections.values()]
    .filter(
      (connection) =>
        eventById.has(connection.fromEventId) &&
        eventById.has(connection.toEventId),
    )
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function buildFlowCollection(
  events: AtlasEvent[],
  connections: AtlasConnection[],
): FeatureCollection<LineString, Record<string, string>> {
  const eventById = new Map(events.map((event) => [event.id, event]));
  return {
    type: "FeatureCollection",
    features: connections.flatMap((connection) => {
      const from = eventById.get(connection.fromEventId);
      const to = eventById.get(connection.toEventId);
      if (!from || !to) return [];
      return [
        {
          type: "Feature",
          geometry: {
            type: "LineString",
            coordinates: curvedPath(from.venueCoordinates, to.venueCoordinates),
          },
          properties: {
            id: connection.id,
            fromEventId: from.id,
            toEventId: to.id,
            type: connection.type,
            label: connection.label,
            industry: connection.industry,
          },
        } satisfies Feature<LineString, Record<string, string>>,
      ];
    }),
  };
}

export function buildColumnCollection(
  events: AtlasEvent[],
): FeatureCollection<Polygon, Record<string, string | number>> {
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
  return {
    type: "FeatureCollection",
    features: [...groups.values()].map((group) => {
      const first = group[0];
      const center = group.reduce(
        ([longitude, latitude], event) => [
          longitude + event.venueCoordinates[0] / group.length,
          latitude + event.venueCoordinates[1] / group.length,
        ],
        [0, 0],
      );
      const offset = industryIndex.get(first.industry) ?? 0;
      const longitudeOffset = (offset % 2 === 0 ? -1 : 1) * 0.00065;
      const latitudeOffset = (offset < 2 ? -1 : 1) * 0.00055;
      const longitude = center[0] + longitudeOffset;
      const latitude = center[1] + latitudeOffset;
      const width = 0.00042;
      const height = 0.00042;
      return {
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [longitude - width, latitude - height],
              [longitude + width, latitude - height],
              [longitude + width, latitude + height],
              [longitude - width, latitude + height],
              [longitude - width, latitude - height],
            ],
          ],
        },
        properties: {
          id: `${first.cityId}-${first.illustrativeArea}-${first.industry}`,
          cityId: first.cityId,
          area: first.illustrativeArea,
          industry: first.industry,
          count: group.length,
          height: Math.max(90, group.length * 82),
          longitude: center[0],
          latitude: center[1],
          eventIds: group.map((event) => event.id).join(","),
        },
      } satisfies Feature<Polygon, Record<string, string | number>>;
    }),
  };
}

export function buildNetworkNodeCollection(
  rangeEvents: AtlasEvent[],
  selectedEvent: AtlasEvent | null,
): FeatureCollection<Point, Record<string, string>> {
  if (!selectedEvent) return { type: "FeatureCollection", features: [] };
  const allowed = new Set([
    selectedEvent.id,
    ...rangeEvents
      .filter((event) =>
        selectedEvent.network.relatedEventIds.includes(event.id),
      )
      .map((event) => event.id),
  ]);
  return {
    type: "FeatureCollection",
    features: rangeEvents
      .filter((event) => allowed.has(event.id))
      .map((event) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: event.venueCoordinates },
        properties: {
          id: event.id,
          title: event.title,
          industry: event.industry,
          cityId: event.cityId,
        },
      })),
  };
}

function curvedPath(
  from: [number, number],
  to: [number, number],
): [number, number][] {
  const deltaLongitude = to[0] - from[0];
  const deltaLatitude = to[1] - from[1];
  const distance = Math.hypot(deltaLongitude, deltaLatitude);
  const arch = Math.max(0.018, Math.min(5.5, distance * 0.14));
  const control: [number, number] = [
    (from[0] + to[0]) / 2,
    (from[1] + to[1]) / 2 + arch,
  ];
  return Array.from({ length: 25 }, (_, index) => {
    const t = index / 24;
    const inverse = 1 - t;
    return [
      inverse * inverse * from[0] +
        2 * inverse * t * control[0] +
        t * t * to[0],
      inverse * inverse * from[1] +
        2 * inverse * t * control[1] +
        t * t * to[1],
    ];
  });
}

function groupBy<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const groupKey = key(item);
    const group = groups.get(groupKey) ?? [];
    group.push(item);
    groups.set(groupKey, group);
  }
  return groups;
}

function sortByStart(events: AtlasEvent[]) {
  return [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
