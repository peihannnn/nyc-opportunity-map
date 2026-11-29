import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";

import { createDbClient } from "../db/client";
import { entries, type NewEntry } from "../db/schema";
import { getEntryByIdWithDb } from "./queries";

/**
 * Integration test for `getEntryByIdWithDb` (Entry detail fetch, Requirement
 * 1.5) against the real local Supabase Postgres via the guard-free client.
 *
 * Covers the four behaviors the detail page depends on:
 *   - a PUBLIC entry is returned by its id,
 *   - a HIDDEN entry resolves to null (detail page 404s),
 *   - a RETIRED entry resolves to null (detail page 404s),
 *   - a well-formed but non-existent id resolves to null.
 *
 * Isolation mirrors the other query suites: this file inserts its own marked
 * fixtures in `beforeAll`, asserts against their own ids, and deletes exactly
 * those ids in `afterAll`, so it is unaffected by the 10 dev rows or parallel
 * suites.
 */
const { db, client } = createDbClient();

const MARKER = "ENTRYBYID_MARKER";

function fixture(
  overrides: Partial<NewEntry> & { programName: string },
): NewEntry {
  return {
    programName: overrides.programName,
    organizationName: "Fixture Org",
    description: "A fixture entry for entry-by-id tests.",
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
    lastVerifiedAt: new Date("2026-01-15T00:00:00Z"),
    hidden: overrides.hidden ?? false,
    retired: overrides.retired ?? false,
  };
}

const ids = {
  public: "",
  hidden: "",
  retired: "",
};
let fixtureIds: string[] = [];

beforeAll(async () => {
  const inserted = await db
    .insert(entries)
    .values([
      fixture({ programName: "EBI public" }),
      fixture({ programName: "EBI hidden", hidden: true }),
      fixture({ programName: "EBI retired", retired: true }),
    ])
    .returning({ id: entries.id });

  ids.public = inserted[0].id;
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

describe("getEntryByIdWithDb", () => {
  it("returns a public entry by id", async () => {
    const entry = await getEntryByIdWithDb(db, ids.public);
    expect(entry).not.toBeNull();
    expect(entry!.id).toBe(ids.public);
    expect(entry!.programName).toBe("EBI public");
  });

  it("returns null for a hidden entry", async () => {
    expect(await getEntryByIdWithDb(db, ids.hidden)).toBeNull();
  });

  it("returns null for a retired entry", async () => {
    expect(await getEntryByIdWithDb(db, ids.retired)).toBeNull();
  });

  it("returns null for a non-existent id", async () => {
    // A valid-shaped UUID that is not in the table.
    expect(
      await getEntryByIdWithDb(db, "00000000-0000-0000-0000-000000000000"),
    ).toBeNull();
  });

  it("returns null for a malformed (non-UUID) id without a DB cast error", async () => {
    // Guarded before the query: a non-UUID id can never match a uuid column,
    // so it resolves to null (→ 404) rather than throwing a Postgres cast error.
    expect(await getEntryByIdWithDb(db, "not-a-uuid")).toBeNull();
    expect(await getEntryByIdWithDb(db, "")).toBeNull();
    expect(await getEntryByIdWithDb(db, "12345")).toBeNull();
  });
});
