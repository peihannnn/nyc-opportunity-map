import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";

import { createDbClient } from "../db/client";
import { entries, type Entry, type NewEntry } from "../db/schema";
import { getEntriesWithDb } from "./queries";
import { toMapEntry, type MapEntry } from "./map-entry";

/**
 * Tests for the `MapEntry` projection that `GET /api/entries` returns.
 *
 * Two guarantees matter for the Map View:
 *   1. The projection exposes ONLY raw individual Entry fields and no computed
 *      composite/score field, and no visibility/health/curation columns
 *      (Property 10 / Requirement 2.5).
 *   2. The route's pipeline (`getEntries` → `toMapEntry`) never surfaces a
 *      hidden or retired entry (Property 7). The route uses the SAME query
 *      layer the Directory uses; this suite exercises that layer with the
 *      guard-free client against the real local Postgres, then projects.
 */

/** The EXACT set of keys a MapEntry may contain. */
const ALLOWED_KEYS = [
  "id",
  "programName",
  "organizationName",
  "category",
  "costClassification",
  "borough",
  "neighborhood",
  "latitude",
  "longitude",
].sort();

/** A full Entry object for the pure projection test. */
function fullEntry(): Entry {
  return {
    id: "11111111-1111-1111-1111-111111111111",
    programName: "Alpha",
    organizationName: "Org",
    description: "desc",
    category: "Learning Programs",
    stageEligibility: ["High School"],
    costClassification: "Free",
    borough: "Brooklyn",
    neighborhood: null,
    tags: null,
    latitude: 40.7,
    longitude: -73.9,
    eligibilityNotes: null,
    applicationStatus: "Not confirmed",
    deadlineType: "Not confirmed",
    applicationDeadline: null,
    directNextStepUrl: null,
    scheduleSummary: "Not confirmed",
    deliveryFormat: "Not confirmed",
    compensationSummary: "Not confirmed",
    websiteUrl: "https://example.org",
    sourceOrgName: "Org",
    sourceUrl: "https://example.org/s",
    lastVerifiedAt: new Date("2026-01-01T00:00:00Z"),
    hidden: false,
    retired: false,
    healthCheckStatus: null,
    healthCheckCode: null,
    healthLastOkAt: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
  };
}

describe("toMapEntry — projection shape (Property 10)", () => {
  it("exposes exactly the allowed raw fields and nothing else", () => {
    const projected = toMapEntry(fullEntry());
    expect(Object.keys(projected).sort()).toEqual(ALLOWED_KEYS);
  });

  it("omits visibility, health, and source/verification fields", () => {
    const projected = toMapEntry(fullEntry()) as unknown as Record<
      string,
      unknown
    >;
    for (const forbidden of [
      "hidden",
      "retired",
      "healthCheckStatus",
      "healthCheckCode",
      "healthLastOkAt",
      "description",
      "eligibilityNotes",
      "sourceUrl",
      "lastVerifiedAt",
    ]) {
      expect(projected).not.toHaveProperty(forbidden);
    }
  });

  it("contains no composite/score-like numeric field", () => {
    const projected = toMapEntry(fullEntry()) as unknown as Record<
      string,
      unknown
    >;
    // The only numeric fields are the raw coordinates; nothing derived.
    const numericKeys = Object.keys(projected).filter(
      (k) => typeof projected[k] === "number",
    );
    expect(numericKeys.sort()).toEqual(["latitude", "longitude"]);
    for (const key of Object.keys(projected)) {
      expect(key).not.toMatch(/score|index|rank|density|composite/i);
    }
  });
});

// --- DB-backed exclusion check (mirrors the API route's pipeline) -----------

const { db, client } = createDbClient();
const MARKER = "MAPENTRY_MARKER";

function fixture(
  overrides: Partial<NewEntry> & { programName: string },
): NewEntry {
  return {
    programName: overrides.programName,
    organizationName: "Fixture Org",
    description: "Fixture entry for map-entry tests.",
    category: "Learning Programs",
    stageEligibility: ["High School"],
    costClassification: "Free",
    borough: overrides.borough ?? "Brooklyn",
    neighborhood: null,
    tags: null,
    latitude: overrides.latitude ?? 40.7,
    longitude: overrides.longitude ?? -73.9,
    eligibilityNotes: null,
    websiteUrl: "https://example.org/fixture",
    sourceOrgName: MARKER,
    sourceUrl: "https://example.org/fixture/source",
    lastVerifiedAt: new Date("2026-01-15T00:00:00Z"),
    hidden: overrides.hidden ?? false,
    retired: overrides.retired ?? false,
  };
}

const ids = { visible: "", hidden: "", retired: "" };
let fixtureIds: string[] = [];

beforeAll(async () => {
  const inserted = await db
    .insert(entries)
    .values([
      fixture({ programName: "MapEntry visible" }),
      fixture({ programName: "MapEntry hidden", hidden: true }),
      fixture({ programName: "MapEntry retired", retired: true }),
    ])
    .returning({ id: entries.id });
  ids.visible = inserted[0].id;
  ids.hidden = inserted[1].id;
  ids.retired = inserted[2].id;
  fixtureIds = inserted.map((r) => r.id);
});

afterAll(async () => {
  if (fixtureIds.length > 0) {
    await db.delete(entries).where(inArray(entries.id, fixtureIds));
  }
  await client.end();
});

describe("map pipeline — hidden/retired exclusion (Property 7)", () => {
  it("never projects a hidden or retired entry to the map", async () => {
    const rows = await getEntriesWithDb(db, {});
    const projected: MapEntry[] = rows.map(toMapEntry);
    const projectedIds = new Set(projected.map((e) => e.id));

    expect(projectedIds.has(ids.visible)).toBe(true);
    expect(projectedIds.has(ids.hidden)).toBe(false);
    expect(projectedIds.has(ids.retired)).toBe(false);
  });
});
