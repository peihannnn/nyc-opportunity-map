import { describe, expect, it } from "vitest";

import {
  FIVE_BOROUGHS,
  countByBorough,
  hasValidCoordinates,
  splitByMappability,
  type MappableEntry,
} from "./geo";

/**
 * Unit tests for the pure geographic helpers behind the Map View.
 *
 * These lock in the "honest geography" rules: a missing, out-of-range, or
 * null-island coordinate must NOT be treated as a plottable point, and borough
 * counts are plain counts that always include every one of the five boroughs.
 */

function entry(
  overrides: Partial<MappableEntry> & { id: string },
): MappableEntry {
  return {
    id: overrides.id,
    programName: overrides.programName ?? "Program",
    organizationName: overrides.organizationName ?? "Org",
    category: overrides.category ?? "Learning Programs",
    borough: overrides.borough ?? "Brooklyn",
    neighborhood: overrides.neighborhood ?? null,
    latitude: overrides.latitude ?? null,
    longitude: overrides.longitude ?? null,
  };
}

describe("hasValidCoordinates", () => {
  it("accepts a valid NYC coordinate", () => {
    expect(
      hasValidCoordinates(
        entry({ id: "a", latitude: 40.73, longitude: -73.99 }),
      ),
    ).toBe(true);
  });

  it("rejects null coordinates", () => {
    expect(hasValidCoordinates(entry({ id: "a" }))).toBe(false);
    expect(
      hasValidCoordinates(entry({ id: "b", latitude: 40.7, longitude: null })),
    ).toBe(false);
    expect(
      hasValidCoordinates(entry({ id: "c", latitude: null, longitude: -73.9 })),
    ).toBe(false);
  });

  it("rejects NaN and out-of-range values", () => {
    expect(
      hasValidCoordinates(entry({ id: "a", latitude: NaN, longitude: -73.9 })),
    ).toBe(false);
    expect(
      hasValidCoordinates(entry({ id: "b", latitude: 200, longitude: -73.9 })),
    ).toBe(false);
    expect(
      hasValidCoordinates(entry({ id: "c", latitude: 40.7, longitude: -999 })),
    ).toBe(false);
  });

  it("rejects the null-island (0, 0) sentinel", () => {
    expect(
      hasValidCoordinates(entry({ id: "a", latitude: 0, longitude: 0 })),
    ).toBe(false);
  });
});

describe("splitByMappability", () => {
  it("partitions located and unlocated entries without inventing points", () => {
    const entries = [
      entry({ id: "located", latitude: 40.73, longitude: -73.99 }),
      entry({ id: "null-coords" }),
      entry({ id: "bad", latitude: 0, longitude: 0 }),
    ];
    const { located, unlocated } = splitByMappability(entries);
    expect(located.map((e) => e.id)).toEqual(["located"]);
    expect(unlocated.map((e) => e.id).sort()).toEqual(["bad", "null-coords"]);
    // Located entries expose narrowed numeric coordinates.
    expect(typeof located[0].latitude).toBe("number");
    expect(typeof located[0].longitude).toBe("number");
  });

  it("handles an all-unlocated set (every dev-seed row has null coords)", () => {
    const entries = [entry({ id: "a" }), entry({ id: "b" })];
    const { located, unlocated } = splitByMappability(entries);
    expect(located).toEqual([]);
    expect(unlocated).toHaveLength(2);
  });
});

describe("countByBorough", () => {
  it("always includes all five boroughs, even at zero", () => {
    const counts = countByBorough([]);
    for (const borough of FIVE_BOROUGHS) {
      expect(counts[borough]).toBe(0);
    }
  });

  it("counts entries per borough as plain counts", () => {
    const counts = countByBorough([
      entry({ id: "1", borough: "Brooklyn" }),
      entry({ id: "2", borough: "Brooklyn" }),
      entry({ id: "3", borough: "Queens" }),
    ]);
    expect(counts.Brooklyn).toBe(2);
    expect(counts.Queens).toBe(1);
    expect(counts.Manhattan).toBe(0);
  });

  it("counts Citywide entries under a Citywide key, not dropped", () => {
    const counts = countByBorough([entry({ id: "1", borough: "Citywide" })]);
    expect(counts.Citywide).toBe(1);
  });
});

describe("coordinate honesty", () => {
  it("only ever yields points from real coordinates (no approximation path)", () => {
    // Every entry here lacks valid coordinates; none may become a located
    // point. This guards the rule that the map never approximates a location.
    const entries = [
      entry({ id: "a", borough: "Manhattan" }),
      entry({ id: "b", borough: "Bronx", latitude: 0, longitude: 0 }),
      entry({ id: "c", borough: "Queens", latitude: NaN, longitude: -73.9 }),
    ];
    const { located, unlocated } = splitByMappability(entries);
    expect(located).toEqual([]);
    expect(unlocated).toHaveLength(3);
  });
});
