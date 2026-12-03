import { describe, expect, it } from "vitest";
import { buildAtlasDemoEvents } from "./fixtures";
import {
  buildActivityColumns,
  buildAtlasConnections,
  buildActivityCellFeatures,
  buildFlowParticles,
  activityCellSizeMeters,
  filterAtlasConnections,
} from "./visual-layers";

describe("City Atlas spatial layer contracts", () => {
  const events = buildAtlasDemoEvents(new Date("2026-12-01T12:00:00.000Z"));

  it("creates only explicit synthetic organizer, series, program, and temporal links", () => {
    const links = buildAtlasConnections(events);
    expect(links.length).toBeGreaterThan(0);
    expect(new Set(links.map((link) => link.type))).toEqual(
      new Set(["shared-organizer", "conference-series", "cross-city-program"]),
    );
    expect(
      links.every(
        (link) =>
          events.some((event) => event.id === link.fromEventId) &&
          events.some((event) => event.id === link.toEventId),
      ),
    ).toBe(true);
  });

  it("aggregates tower heights from matching event counts without losing records", () => {
    const nycEvents = events.filter((event) => event.cityId === "nyc");
    const columns = buildActivityColumns(nycEvents);
    expect(columns.reduce((sum, column) => sum + column.count, 0)).toBe(
      nycEvents.length,
    );
    expect(
      columns.every(
        (column) =>
          column.heightMeters ===
          Math.min(78, 26 + Math.sqrt(column.count) * 24),
      ),
    ).toBe(true);
    expect(
      columns.every((column) => column.eventIds.length === column.count),
    ).toBe(true);
  });

  it("places directional particles on deterministic explicit relationships", () => {
    const links = buildAtlasConnections(events).slice(0, 12);
    const first = buildFlowParticles(events, links, 0.35);
    const second = buildFlowParticles(events, links, 0.35);
    expect(first).toEqual(second);
    expect(first.map((particle) => particle.id)).toEqual(
      links.map((link) => link.id),
    );
    expect(
      first.every((particle) => particle.position.every(Number.isFinite)),
    ).toBe(true);
  });

  it("aggregates sparse filtered demo records into count cells without losing IDs", () => {
    const candidates = events.filter(
      (event) => event.cityId === "nyc" && event.industry === "AI",
    );
    const cells = buildActivityCellFeatures(candidates, 900);
    const representedIds = new Set(
      cells.features.flatMap((feature) => feature.properties.eventIds),
    );
    expect([...representedIds].sort()).toEqual(
      candidates.map((event) => event.id).sort(),
    );
    expect(
      cells.features.every(
        (feature) =>
          feature.properties.count === feature.properties.eventIds.length &&
          feature.properties.industry === "AI" &&
          feature.properties.industryCounts.AI === feature.properties.count &&
          feature.properties.center.every(Number.isFinite) &&
          feature.geometry.type === "Polygon",
      ),
    ).toBe(true);
    expect(cells.features.length).toBeLessThanOrEqual(candidates.length);
  });

  it("shows even a single sparse record as an honest one-count cell", () => {
    const oneRecord = events
      .filter((event) => event.cityId === "nyc")
      .slice(0, 1);
    const cells = buildActivityCellFeatures(oneRecord, 900);
    expect(cells.features).toHaveLength(1);
    expect(cells.features[0].properties.count).toBe(1);
    expect(cells.features[0].properties.eventIds).toEqual([oneRecord[0].id]);
  });

  it("converts the density legend's pixel cell into Deck's meter unit", () => {
    const metersAtCityZoom = activityCellSizeMeters(36, 12.7, 40.7);
    expect(metersAtCityZoom).toBeGreaterThan(500);
    expect(metersAtCityZoom).toBeLessThan(800);
    expect(activityCellSizeMeters(24, 14.5, 37.8)).toBeLessThan(
      metersAtCityZoom,
    );
  });

  it("shows only flow paths whose endpoints remain in the active event set", () => {
    const links = buildAtlasConnections(events);
    const local = links.find((link) => {
      const from = events.find((event) => event.id === link.fromEventId);
      const to = events.find((event) => event.id === link.toEventId);
      return from?.cityId === "nyc" && to?.cityId === "nyc";
    });
    expect(local).toBeDefined();
    if (!local) return;
    const from = events.find((event) => event.id === local.fromEventId)!;
    const to = events.find((event) => event.id === local.toEventId)!;
    expect(filterAtlasConnections([local], [from], "nyc", false)).toEqual([]);
    expect(filterAtlasConnections([local], [from, to], "nyc", false)).toEqual([
      local,
    ]);
    expect(
      filterAtlasConnections([local], [from, to], "san-francisco", false),
    ).toEqual([]);
  });
});
