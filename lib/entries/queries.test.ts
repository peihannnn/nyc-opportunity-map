import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";

import { createDbClient } from "../db/client";
import { entries, type NewEntry } from "../db/schema";
import { getEntriesWithDb, type EntryFilters } from "./queries";

/**
 * Unit tests for the Entry query layer, run against the REAL local Supabase
 * Postgres via the guard-free Drizzle client (`lib/db/client.ts`).
 *
 * ## Isolation strategy
 *
 * These tests do NOT depend on the existing 10 dev rows. The suite inserts its
 * own fixtures with a unique marker (`QUERYTEST_MARKER` in `source_org_name`)
 * and distinct, recognizable values. `beforeAll` inserts the fixtures;
 * `afterAll` deletes exactly those fixture ids and closes the connection. All
 * assertions are made against the fixtures' own ids/counts, so other rows in
 * the table (the 10 dev rows, rows from parallel suites) never affect results.
 */

const { db, client } = createDbClient();

const MARKER = "QUERYTEST_MARKER";

/** Build a fixture row with sensible defaults overridden by `overrides`. */
function fixture(
  overrides: Partial<NewEntry> & { programName: string },
): NewEntry {
  return {
    programName: overrides.programName,
    organizationName: overrides.organizationName ?? "Fixture Org",
    description: overrides.description ?? "A fixture entry for query tests.",
    category: overrides.category ?? "Learning Programs",
    stageEligibility: overrides.stageEligibility ?? ["High School"],
    costClassification: overrides.costClassification ?? "Free",
    borough: overrides.borough ?? "Brooklyn",
    neighborhood: overrides.neighborhood ?? null,
    tags: overrides.tags ?? null,
    latitude: overrides.latitude ?? null,
    longitude: overrides.longitude ?? null,
    eligibilityNotes: overrides.eligibilityNotes ?? null,
    applicationStatus: overrides.applicationStatus ?? "Not confirmed",
    websiteUrl: overrides.websiteUrl ?? "https://example.org/fixture",
    sourceOrgName: MARKER,
    sourceUrl: overrides.sourceUrl ?? "https://example.org/fixture/source",
    lastVerifiedAt:
      overrides.lastVerifiedAt ?? new Date("2026-01-15T00:00:00Z"),
    hidden: overrides.hidden ?? false,
    retired: overrides.retired ?? false,
  };
}

// Fixture definitions keyed by a short label so assertions read clearly.
const FIXTURES = {
  // Manhattan, Learning Programs, Free, High School, tag "robotics"
  a: fixture({
    programName: "Alpha Coding Club",
    description: "An after-school program about building apps.",
    category: "Learning Programs",
    borough: "Manhattan",
    costClassification: "Free",
    stageEligibility: ["High School"],
    tags: ["robotics", "stem"],
  }),
  // Brooklyn, Career-Readiness, Low-Cost, College Student, desc has "mentorship"
  b: fixture({
    programName: "Beta Career Lab",
    description: "Resume and interview MENTORSHIP for students.",
    category: "Career-Readiness Programs",
    borough: "Brooklyn",
    costClassification: "Low-Cost",
    stageEligibility: ["College Student", "Recent Graduate / Early Career"],
    tags: null,
  }),
  // Queens, Scholarships, Free, Recent Graduate, name has "finance"
  c: fixture({
    programName: "Gamma Finance Scholarship",
    description: "Supports tuition and living costs.",
    category: "Scholarships and Financial Aid",
    borough: "Queens",
    costClassification: "Free",
    stageEligibility: ["Recent Graduate / Early Career"],
    tags: ["aid"],
  }),
  // Tag-only match: name/description do NOT contain "weldingxyz", a tag does.
  tagOnly: fixture({
    programName: "Delta Trades Program",
    description: "Hands-on vocational training in the Bronx.",
    category: "Learning Programs",
    borough: "Bronx",
    costClassification: "Free",
    stageEligibility: ["High School"],
    tags: ["weldingxyz", "trades"],
  }),
  // Hidden row that otherwise matches a borough=Manhattan filter.
  hidden: fixture({
    programName: "Epsilon Hidden Program",
    description: "Should never appear in public results.",
    category: "Learning Programs",
    borough: "Manhattan",
    costClassification: "Free",
    stageEligibility: ["High School"],
    tags: ["robotics"],
    hidden: true,
  }),
  // Retired row that otherwise matches a borough=Manhattan filter.
  retired: fixture({
    programName: "Zeta Retired Program",
    description: "Should never appear in public results.",
    category: "Learning Programs",
    borough: "Manhattan",
    costClassification: "Free",
    stageEligibility: ["High School"],
    tags: ["robotics"],
    retired: true,
  }),
  closed: fixture({
    programName: "Eta Closed Program",
    description: "A closed opportunity that should not appear by default.",
    category: "Career-Readiness Programs",
    borough: "Brooklyn",
    applicationStatus: "Closed",
  }),
} as const;

type FixtureKey = keyof typeof FIXTURES;

// Populated in beforeAll: label -> inserted id.
const ids: Record<FixtureKey, string> = {} as Record<FixtureKey, string>;
// All inserted fixture ids, for cleanup and for subset filtering of results.
let allFixtureIds: string[] = [];

/** Run the query and keep only rows that belong to THIS suite's fixtures. */
async function queryFixtureIds(filters: EntryFilters): Promise<string[]> {
  const rows = await getEntriesWithDb(db, filters);
  return rows
    .filter((r) => allFixtureIds.includes(r.id))
    .map((r) => r.id)
    .sort();
}

function expectIds(actual: string[], expectedKeys: FixtureKey[]): void {
  const expected = expectedKeys.map((k) => ids[k]).sort();
  expect(actual).toEqual(expected);
}

beforeAll(async () => {
  const keys = Object.keys(FIXTURES) as FixtureKey[];
  const inserted = await db
    .insert(entries)
    .values(keys.map((k) => FIXTURES[k]))
    .returning({ id: entries.id });

  keys.forEach((k, i) => {
    ids[k] = inserted[i].id;
  });
  allFixtureIds = keys.map((k) => ids[k]);
});

afterAll(async () => {
  if (allFixtureIds.length > 0) {
    await db.delete(entries).where(inArray(entries.id, allFixtureIds));
  }
  await client.end();
});

describe("getEntries — filters in isolation", () => {
  it("filters by borough", async () => {
    // Manhattan public fixtures: only `a` (hidden/retired excluded).
    expectIds(await queryFixtureIds({ borough: "Manhattan" }), ["a"]);
  });

  it("filters by category", async () => {
    expectIds(
      await queryFixtureIds({ category: "Scholarships and Financial Aid" }),
      ["c"],
    );
  });

  it("filters by stage via array membership", async () => {
    // College Student appears only in fixture `b`'s stage_eligibility.
    expectIds(await queryFixtureIds({ stage: "College Student" }), ["b"]);
  });

  it("filters by cost", async () => {
    // Low-Cost: only fixture `b` among the fixtures.
    expectIds(await queryFixtureIds({ cost: "Low-Cost" }), ["b"]);
  });

  it("filters by q across name and description", async () => {
    // "mentorship" is in fixture b's description.
    expectIds(await queryFixtureIds({ q: "mentorship" }), ["b"]);
    // "finance" is in fixture c's name.
    expectIds(await queryFixtureIds({ q: "finance" }), ["c"]);
  });
});

describe("getEntries — tag-only match", () => {
  it("returns a row matched ONLY via a tags value", async () => {
    // "weldingxyz" is not in any name/description, only in tagOnly's tags.
    expectIds(await queryFixtureIds({ q: "weldingxyz" }), ["tagOnly"]);
  });
});

describe("getEntries — case-insensitivity of q", () => {
  it("uppercase query matches lowercase content", async () => {
    // "robotics" (lowercase) is a tag on fixture a; query uppercase.
    expectIds(await queryFixtureIds({ q: "ROBOTICS" }), ["a"]);
  });

  it("lowercase query matches uppercase content", async () => {
    // "MENTORSHIP" (uppercase) is in fixture b's description; query lowercase.
    expectIds(await queryFixtureIds({ q: "mentorship" }), ["b"]);
  });
});

describe("getEntries — combined filters (ANDed)", () => {
  it("applies all filters simultaneously", async () => {
    // borough=Manhattan AND category=Learning AND cost=Free AND stage=HS AND q=robotics
    expectIds(
      await queryFixtureIds({
        borough: "Manhattan",
        category: "Learning Programs",
        cost: "Free",
        stage: "High School",
        q: "robotics",
      }),
      ["a"],
    );
  });

  it("returns empty when combined filters match nothing", async () => {
    // Manhattan but Low-Cost: no public fixture matches.
    expectIds(
      await queryFixtureIds({ borough: "Manhattan", cost: "Low-Cost" }),
      [],
    );
  });
});

describe("getEntries — no-filter", () => {
  it("returns all public fixtures (non-hidden, non-retired)", async () => {
    expectIds(await queryFixtureIds({}), ["a", "b", "c", "tagOnly"]);
  });
});

describe("getEntries — hidden/retired exclusion", () => {
  it("excludes hidden and retired rows even when they match the filters", async () => {
    // A filter that the hidden+retired fixtures satisfy on every provided
    // dimension; only the public fixture `a` may be returned.
    expectIds(
      await queryFixtureIds({
        borough: "Manhattan",
        category: "Learning Programs",
        cost: "Free",
        stage: "High School",
        q: "robotics",
      }),
      ["a"],
    );
  });

  it("never returns hidden/retired ids under a no-filter query", async () => {
    const result = await queryFixtureIds({});
    expect(result).not.toContain(ids.hidden);
    expect(result).not.toContain(ids.retired);
    expect(result).not.toContain(ids.closed);
  });
});
