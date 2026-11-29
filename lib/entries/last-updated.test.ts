import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";

import { createDbClient } from "../db/client";
import { entries, type NewEntry } from "../db/schema";
import { getLastUpdatedWithDb } from "./queries";

/**
 * Integration test for `getLastUpdatedWithDb` (Requirement 9.5) against the real
 * local Supabase Postgres via the guard-free Drizzle client.
 *
 * Isolation follows the same strategy as `queries.test.ts`: the suite inserts
 * its own marked fixtures and asserts only relative to them. Because
 * `getLastUpdatedWithDb` computes a MAX across the WHOLE public table (it cannot
 * be scoped to this suite's rows), each assertion checks that the returned
 * value is at least this suite's newest PUBLIC date and is never earlier than
 * the hidden/retired fixture dates would imply — i.e. it proves the newest
 * public date is reflected and that a hidden/retired row never raises the max.
 */
const { db, client } = createDbClient();

const MARKER = "LASTUPDATED_MARKER";

// Distinct, recognizable dates. The hidden/retired row carries the LATEST date
// of all; if it ever leaked into the MAX, the returned value would equal it.
const PUBLIC_OLDER = new Date("2026-02-01T00:00:00Z");
const PUBLIC_NEWEST = new Date("2026-06-15T00:00:00Z");
const HIDDEN_LATEST = new Date("2030-01-01T00:00:00Z");

function fixture(
  overrides: Partial<NewEntry> & { programName: string },
): NewEntry {
  return {
    programName: overrides.programName,
    organizationName: "Fixture Org",
    description: "A fixture entry for last-updated tests.",
    category: "Learning Programs",
    stageEligibility: ["High School"],
    costClassification: "Free",
    borough: "Brooklyn",
    neighborhood: null,
    tags: null,
    latitude: null,
    longitude: null,
    eligibilityNotes: null,
    websiteUrl: "https://example.org/fixture",
    sourceOrgName: MARKER,
    sourceUrl: "https://example.org/fixture/source",
    lastVerifiedAt: overrides.lastVerifiedAt ?? PUBLIC_OLDER,
    hidden: overrides.hidden ?? false,
    retired: overrides.retired ?? false,
  };
}

let fixtureIds: string[] = [];

beforeAll(async () => {
  const rows: NewEntry[] = [
    fixture({ programName: "LU older public", lastVerifiedAt: PUBLIC_OLDER }),
    fixture({ programName: "LU newest public", lastVerifiedAt: PUBLIC_NEWEST }),
    fixture({
      programName: "LU hidden latest",
      lastVerifiedAt: HIDDEN_LATEST,
      hidden: true,
    }),
    fixture({
      programName: "LU retired latest",
      lastVerifiedAt: HIDDEN_LATEST,
      retired: true,
    }),
  ];
  const inserted = await db
    .insert(entries)
    .values(rows)
    .returning({ id: entries.id });
  fixtureIds = inserted.map((r) => r.id);
});

afterAll(async () => {
  if (fixtureIds.length > 0) {
    await db.delete(entries).where(inArray(entries.id, fixtureIds));
  }
  await client.end();
});

describe("getLastUpdatedWithDb", () => {
  it("returns a date at least as new as the newest public fixture", async () => {
    const result = await getLastUpdatedWithDb(db);
    expect(result).not.toBeNull();
    expect(result!.getTime()).toBeGreaterThanOrEqual(PUBLIC_NEWEST.getTime());
  });

  it("never reflects a hidden or retired row's later date", async () => {
    const result = await getLastUpdatedWithDb(db);
    // HIDDEN_LATEST is far in the future (2030); no real public row reaches it,
    // so if the exclusion were broken the MAX would equal HIDDEN_LATEST.
    expect(result!.getTime()).toBeLessThan(HIDDEN_LATEST.getTime());
  });
});
