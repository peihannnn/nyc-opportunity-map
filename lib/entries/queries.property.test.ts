import { afterAll, describe, expect, it } from "vitest";
import fc from "fast-check";
import { inArray } from "drizzle-orm";

import { createDbClient } from "../db/client";
import { entries, type Entry, type NewEntry } from "../db/schema";
import { entryMatches, getEntriesWithDb, type EntryFilters } from "./queries";
import { BOROUGHS, CATEGORIES, COSTS, STAGES } from "../seed/types";

/**
 * Property tests for the Entry query layer (Tasks 9.2–9.5).
 *
 * ## Approach: pure helper + integration cross-check
 *
 * The filter/search semantics live in the pure, in-memory `entryMatches`
 * helper, which `getEntriesWithDb` mirrors in SQL. These property tests exercise
 * `entryMatches` heavily (fast, deterministic, >=100 runs each). To guarantee
 * the pure helper and the real SQL query cannot silently diverge, a dedicated
 * integration cross-check inserts a generated dataset into the REAL local
 * Postgres, runs `getEntriesWithDb`, and asserts the SQL result set equals the set
 * produced by filtering the same dataset with `entryMatches`.
 *
 * All generated `Entry` objects use the full schema shape so the helper sees
 * the same fields the DB column selection would return.
 */

const NUM_RUNS = 100;

const { db, client } = createDbClient();

afterAll(async () => {
  await client.end();
});

// --- Arbitraries -------------------------------------------------------------

/**
 * A pool of search-relevant words. Some appear only in tags so the generator
 * can produce tag-only matches; generated query strings are drawn from the same
 * pool (plus noise) so matches actually occur with reasonable frequency.
 */
const WORDS = [
  "coding",
  "mentorship",
  "finance",
  "robotics",
  "welding",
  "design",
  "music",
  "science",
  "writing",
  "health",
];

const wordArb = fc.constantFrom(...WORDS);

/** Free text built from the word pool plus arbitrary filler. */
const textArb = fc
  .array(fc.oneof(wordArb, fc.string({ maxLength: 6 })), {
    minLength: 0,
    maxLength: 5,
  })
  .map((parts) => parts.join(" "));

/** Build a full in-memory Entry (schema select shape) from generated parts. */
function makeEntry(parts: {
  idSeed: number;
  programName: string;
  description: string;
  category: string;
  stageEligibility: string[];
  costClassification: string;
  borough: string;
  tags: string[] | null;
  hidden: boolean;
  retired: boolean;
}): Entry {
  return {
    id: `gen-${parts.idSeed}`,
    programName: parts.programName,
    organizationName: "Gen Org",
    description: parts.description,
    category: parts.category,
    stageEligibility: parts.stageEligibility,
    costClassification: parts.costClassification,
    borough: parts.borough,
    neighborhood: null,
    tags: parts.tags,
    latitude: null,
    longitude: null,
    eligibilityNotes: null,
    applicationStatus: "Not confirmed",
    deadlineType: "Not confirmed",
    applicationDeadline: null,
    directNextStepUrl: null,
    scheduleSummary: "Not confirmed",
    deliveryFormat: "Not confirmed",
    compensationSummary: "Not confirmed",
    websiteUrl: "https://example.org/gen",
    sourceOrgName: "Gen Org",
    sourceUrl: "https://example.org/gen/source",
    lastVerifiedAt: new Date("2026-01-15T00:00:00Z"),
    hidden: parts.hidden,
    retired: parts.retired,
    healthCheckStatus: null,
    healthCheckCode: null,
    healthLastOkAt: null,
    createdAt: new Date("2026-01-15T00:00:00Z"),
    updatedAt: new Date("2026-01-15T00:00:00Z"),
  };
}

/** Arbitrary Entry. `idSeed` is injected per-array-index for uniqueness. */
const entryPartsArb = fc.record({
  programName: textArb,
  description: textArb,
  category: fc.constantFrom(...CATEGORIES),
  stageEligibility: fc.uniqueArray(fc.constantFrom(...STAGES), {
    minLength: 1,
    maxLength: STAGES.length,
  }),
  costClassification: fc.constantFrom(...COSTS),
  borough: fc.constantFrom(...BOROUGHS),
  tags: fc.option(fc.array(wordArb, { maxLength: 4 }), { nil: null }),
  hidden: fc.boolean(),
  retired: fc.boolean(),
});

const datasetArb = fc
  .array(entryPartsArb, { minLength: 0, maxLength: 12 })
  .map((arr) => arr.map((parts, i) => makeEntry({ idSeed: i, ...parts })));

/** Arbitrary filter set; every field optional (undefined = not filtering). */
const filtersArb: fc.Arbitrary<EntryFilters> = fc.record(
  {
    borough: fc.option(fc.constantFrom(...BOROUGHS), { nil: undefined }),
    category: fc.option(fc.constantFrom(...CATEGORIES), { nil: undefined }),
    stage: fc.option(fc.constantFrom(...STAGES), { nil: undefined }),
    cost: fc.option(fc.constantFrom(...COSTS), { nil: undefined }),
    q: fc.option(fc.oneof(wordArb, fc.string({ maxLength: 6 })), {
      nil: undefined,
    }),
  },
  { requiredKeys: [] },
);

// --- 9.2 Property 1: filter conjunction --------------------------------------

describe("Feature: opportunity-map, Property 1: filter-conjunction", () => {
  // Validates: Requirements 1.3, 1.4
  it("returned entries satisfy every active filter; no satisfying entry is absent", () => {
    fc.assert(
      fc.property(datasetArb, filtersArb, (dataset, filters) => {
        const returned = dataset.filter((e) => entryMatches(e, filters));
        const returnedIds = new Set(returned.map((e) => e.id));

        // Soundness: every returned entry satisfies every active filter and is
        // neither hidden nor retired.
        for (const e of returned) {
          expect(e.hidden).toBe(false);
          expect(e.retired).toBe(false);
          if (filters.borough !== undefined) {
            expect(e.borough).toBe(filters.borough);
          }
          if (filters.category !== undefined) {
            expect(e.category).toBe(filters.category);
          }
          if (filters.cost !== undefined) {
            expect(e.costClassification).toBe(filters.cost);
          }
          if (filters.stage !== undefined) {
            expect(e.stageEligibility).toContain(filters.stage);
          }
        }

        // Completeness: any dataset entry satisfying ALL active filters (and not
        // hidden/retired) must be present in the result.
        for (const e of dataset) {
          const satisfiesAll =
            !e.hidden &&
            !e.retired &&
            (filters.borough === undefined || e.borough === filters.borough) &&
            (filters.category === undefined ||
              e.category === filters.category) &&
            (filters.cost === undefined ||
              e.costClassification === filters.cost) &&
            (filters.stage === undefined ||
              e.stageEligibility.includes(filters.stage)) &&
            searchMatches(e, filters.q);
          if (satisfiesAll) {
            expect(returnedIds.has(e.id)).toBe(true);
          }
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });
});

// --- 9.3 Property 2: search subset -------------------------------------------

/** Reference search predicate independent of entryMatches, for completeness. */
function searchMatches(entry: Entry, q: string | undefined): boolean {
  if (q === undefined) return true;
  const term = q.trim().toLowerCase();
  if (term.length === 0) return true;
  return (
    entry.programName.toLowerCase().includes(term) ||
    entry.description.toLowerCase().includes(term) ||
    (entry.tags ?? []).some((t) => t.toLowerCase().includes(term))
  );
}

describe("Feature: opportunity-map, Property 2: search-subset", () => {
  // Validates: Requirements 1.2
  it("every returned entry contains the term in name/description/tags; no match absent; tag-only matches included", () => {
    // Bias q toward words that occur in the dataset to exercise real matches.
    const nonEmptyQArb = fc.oneof(
      wordArb,
      fc.string({ minLength: 1, maxLength: 6 }),
    );
    fc.assert(
      fc.property(datasetArb, nonEmptyQArb, (dataset, q) => {
        const filters: EntryFilters = { q };
        const returned = dataset.filter((e) => entryMatches(e, filters));
        const term = q.trim().toLowerCase();
        const returnedIds = new Set(returned.map((e) => e.id));

        for (const e of returned) {
          // Not hidden/retired, and term present somewhere (case-insensitive).
          expect(e.hidden).toBe(false);
          expect(e.retired).toBe(false);
          if (term.length > 0) {
            const inName = e.programName.toLowerCase().includes(term);
            const inDesc = e.description.toLowerCase().includes(term);
            const inTags = (e.tags ?? []).some((t) =>
              t.toLowerCase().includes(term),
            );
            expect(inName || inDesc || inTags).toBe(true);
          }
        }

        // Completeness incl. tag-only matches: any non-hidden/non-retired entry
        // whose term appears ONLY in a tag must still be returned.
        for (const e of dataset) {
          if (e.hidden || e.retired) continue;
          if (searchMatches(e, q)) {
            expect(returnedIds.has(e.id)).toBe(true);
          }
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("includes an entry matched ONLY via a tag (explicit construction)", () => {
    fc.assert(
      fc.property(fc.constantFrom(...WORDS), (tagWord) => {
        // Name/description deliberately avoid the tag word.
        const e = makeEntry({
          idSeed: 0,
          programName: "generic program",
          description: "a plain description",
          category: "Learning Programs",
          stageEligibility: ["High School"],
          costClassification: "Free",
          borough: "Bronx",
          tags: [tagWord],
          hidden: false,
          retired: false,
        });
        // Guard: ensure the word truly isn't in name/description.
        fc.pre(
          !e.programName.includes(tagWord) && !e.description.includes(tagWord),
        );
        expect(entryMatches(e, { q: tagWord })).toBe(true);
        expect(entryMatches(e, { q: tagWord.toUpperCase() })).toBe(true);
      }),
      { numRuns: NUM_RUNS },
    );
  });
});

// --- 9.4 Property 7: hidden/retired exclusion --------------------------------

describe("Feature: opportunity-map, Property 7: hidden-retired-exclusion", () => {
  // Validates: Requirements 4.5, 6.4
  it("no hidden or retired entry ever appears, under any filter combination", () => {
    fc.assert(
      fc.property(datasetArb, filtersArb, (dataset, filters) => {
        const returned = dataset.filter((e) => entryMatches(e, filters));
        for (const e of returned) {
          expect(e.hidden).toBe(false);
          expect(e.retired).toBe(false);
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("a hidden or retired entry that otherwise matches every filter is still excluded", () => {
    fc.assert(
      fc.property(
        entryPartsArb,
        fc.constantFrom("hidden", "retired", "both"),
        (parts, flag) => {
          const base = makeEntry({ idSeed: 0, ...parts });
          const e: Entry = {
            ...base,
            hidden: flag === "hidden" || flag === "both",
            retired: flag === "retired" || flag === "both",
          };
          // Build a filter set that the entry satisfies on every dimension.
          const filters: EntryFilters = {
            borough: e.borough as EntryFilters["borough"],
            category: e.category as EntryFilters["category"],
            cost: e.costClassification as EntryFilters["cost"],
            stage: e.stageEligibility[0] as EntryFilters["stage"],
          };
          expect(entryMatches(e, filters)).toBe(false);
        },
      ),
      { numRuns: NUM_RUNS },
    );
  });
});

// --- 9.5 Property 11: stateless / no writes ----------------------------------

describe("Feature: opportunity-map, Property 11: stateless-filtering", () => {
  // Validates: Requirements 5.3
  it("getEntries performs ZERO DB writes for any filter set", async () => {
    // A write-tracking spy that proxies reads to the real db but makes any
    // mutation method throw if ever called by getEntriesWithDb.
    const realDb = db;
    const forbid = (name: string) => () => {
      throw new Error(`getEntriesWithDb attempted a DB write via ${name}()`);
    };
    const spyDb = new Proxy(realDb as object, {
      get(target, prop, receiver) {
        if (prop === "insert" || prop === "update" || prop === "delete") {
          return forbid(String(prop));
        }
        if (prop === "transaction") {
          return forbid("transaction");
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as typeof db;

    await fc.assert(
      fc.asyncProperty(filtersArb, async (filters) => {
        // Must not throw (no insert/update/delete/transaction invoked) and must
        // return an array.
        const rows = await getEntriesWithDb(spyDb, filters);
        expect(Array.isArray(rows)).toBe(true);
      }),
      { numRuns: NUM_RUNS },
    );
  });
});

// --- Integration cross-check: SQL query agrees with the pure helper ----------

describe("integration cross-check: SQL getEntries === entryMatches over the same dataset", () => {
  it("returns the same set as filtering an inserted dataset with the helper", async () => {
    // A unique marker isolates this check's rows from the 10 dev rows and any
    // other suite. Insert a hand-picked dataset covering hidden/retired, tags,
    // every filter dimension, and tag-only matches.
    const MARKER = "QUERY_PROP_XCHECK";
    const base = (
      over: Partial<NewEntry> & { programName: string },
    ): NewEntry => ({
      programName: over.programName,
      organizationName: "XCheck Org",
      description: over.description ?? "plain description",
      category: over.category ?? "Learning Programs",
      stageEligibility: over.stageEligibility ?? ["High School"],
      costClassification: over.costClassification ?? "Free",
      borough: over.borough ?? "Brooklyn",
      neighborhood: null,
      tags: over.tags ?? null,
      latitude: null,
      longitude: null,
      eligibilityNotes: null,
      websiteUrl: "https://example.org/xcheck",
      sourceOrgName: MARKER,
      sourceUrl: "https://example.org/xcheck/source",
      lastVerifiedAt: new Date("2026-01-15T00:00:00Z"),
      hidden: over.hidden ?? false,
      retired: over.retired ?? false,
    });

    const dataset: NewEntry[] = [
      base({
        programName: "coding one",
        borough: "Manhattan",
        tags: ["robotics"],
      }),
      base({
        programName: "mentorship two",
        description: "career MENTORSHIP",
        borough: "Brooklyn",
        category: "Career-Readiness Programs",
        costClassification: "Low-Cost",
        stageEligibility: ["College Student"],
      }),
      base({
        programName: "plain three",
        description: "nothing special",
        borough: "Queens",
        category: "Scholarships and Financial Aid",
        stageEligibility: ["Recent Graduate / Early Career"],
        tags: ["weldingxyz"],
      }),
      base({
        programName: "hidden four",
        borough: "Manhattan",
        tags: ["robotics"],
        hidden: true,
      }),
      base({
        programName: "retired five",
        borough: "Manhattan",
        tags: ["robotics"],
        retired: true,
      }),
    ];

    const inserted = await db.insert(entries).values(dataset).returning();
    const insertedIds = inserted.map((r) => r.id);

    try {
      const filterCases: EntryFilters[] = [
        {},
        { borough: "Manhattan" },
        { category: "Career-Readiness Programs" },
        { cost: "Low-Cost" },
        { stage: "College Student" },
        { q: "mentorship" },
        { q: "ROBOTICS" },
        { q: "weldingxyz" },
        { borough: "Manhattan", q: "robotics", cost: "Free" },
      ];

      for (const filters of filterCases) {
        const sqlRows = await getEntriesWithDb(db, filters);
        const sqlIds = sqlRows
          .map((r) => r.id)
          .filter((id) => insertedIds.includes(id))
          .sort();

        const helperIds = inserted
          .filter((e) => entryMatches(e as Entry, filters))
          .map((e) => e.id)
          .sort();

        expect(sqlIds).toEqual(helperIds);
      }
    } finally {
      await db.delete(entries).where(inArray(entries.id, insertedIds));
    }
  });
});
