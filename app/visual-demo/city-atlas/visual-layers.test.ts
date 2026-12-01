import { describe, expect, it } from "vitest";
import { buildAtlasDemoEvents } from "./fixtures";
import {
  buildAtlasConnections,
  buildColumnCollection,
  buildFlowCollection,
  buildNetworkNodeCollection,
} from "./visual-layers";

describe("City Atlas visual data layers", () => {
  const events = buildAtlasDemoEvents(new Date("2026-12-01T12:00:00.000Z"));

  it("creates explicit cross-city, organizer, series, and temporal connections", () => {
    const connections = buildAtlasConnections(events);
    expect(connections.length).toBeGreaterThan(0);
    expect(new Set(connections.map((connection) => connection.type))).toEqual(
      new Set([
        "shared-organizer",
        "conference-series",
        "cross-city-program",
        "temporal-transition",
      ]),
    );
    expect(
      connections
        .filter((connection) => connection.type === "cross-city-program")
        .some((connection) => {
          const from = events.find(
            (event) => event.id === connection.fromEventId,
          );
          const to = events.find((event) => event.id === connection.toEventId);
          return from?.cityId !== to?.cityId;
        }),
    ).toBe(true);
  });

  it("produces deterministic curved paths and keeps only connections with both endpoints", () => {
    const connections = buildAtlasConnections(events);
    const flow = buildFlowCollection(events, connections);
    expect(flow.features.length).toBe(connections.length);
    expect(
      flow.features.every(
        (feature) => feature.geometry.coordinates.length === 25,
      ),
    ).toBe(true);
    expect(
      buildFlowCollection(events.slice(0, 12), connections).features.every(
        (feature) =>
          events
            .slice(0, 12)
            .some((event) => event.id === feature.properties.fromEventId) &&
          events
            .slice(0, 12)
            .some((event) => event.id === feature.properties.toEventId),
      ),
    ).toBe(true);
  });

  it("aggregates columns from event counts and preserves synthetic network nodes", () => {
    const columns = buildColumnCollection(
      events.filter((event) => event.cityId === "nyc"),
    );
    expect(
      columns.features.reduce(
        (sum, feature) => sum + Number(feature.properties.count),
        0,
      ),
    ).toBe(72);
    expect(
      columns.features.every(
        (feature) => Number(feature.properties.height) > 0,
      ),
    ).toBe(true);

    const selectedEvent = events[0];
    const network = buildNetworkNodeCollection(events, selectedEvent);
    expect(
      network.features.some(
        (feature) => feature.properties.id === selectedEvent.id,
      ),
    ).toBe(true);
    expect(
      network.features.some((feature) =>
        selectedEvent.network.relatedEventIds.includes(feature.properties.id),
      ),
    ).toBe(true);
  });
});
