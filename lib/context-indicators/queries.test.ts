import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";

import { createDbClient } from "@/lib/db/client";
import { contextIndicators, type NewContextIndicator } from "@/lib/db/schema";
import { getCompleteContextIndicatorsWithDb } from "./queries";

/**
 * Integration test for `getCompleteContextIndicatorsWithDb` against the real
 * local Postgres via the guard-free client.
 *
 * Isolation: this suite inserts its own uniquely-prefixed indicator rows,
 * asserts only against those ids, and deletes exactly them in `afterAll`, so it
 * is unaffected by any other rows. It proves the five-borough coverage rule
 * (Requirement 3.4) end-to-end through a real query.
 */
const { db, client } = createDbClient();

const PREFIX = "CITEST_";
const COMPLETE_ID = `${PREFIX}complete`;
const PARTIAL_ID = `${PREFIX}partial`;

const FIVE = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"];

function row(
  indicatorId: string,
  borough: string,
  value: number,
): NewContextIndicator {
  return {
    label: `${indicatorId} label`,
    borough,
    indicatorId,
    value,
    sourceOrg: "Test Source",
    sourceUrl: "https://example.org/indicator",
    publishedAt: "2026-01-01",
  };
}

let insertedIds: string[] = [];

beforeAll(async () => {
  const rows: NewContextIndicator[] = [
    // Complete: all five boroughs.
    ...FIVE.map((b, i) => row(COMPLETE_ID, b, 100 + i)),
    // Partial: only four boroughs (missing Staten Island).
    ...FIVE.slice(0, 4).map((b, i) => row(PARTIAL_ID, b, 200 + i)),
  ];
  const inserted = await db
    .insert(contextIndicators)
    .values(rows)
    .returning({ id: contextIndicators.id });
  insertedIds = inserted.map((r) => r.id);
});

afterAll(async () => {
  if (insertedIds.length > 0) {
    await db
      .delete(contextIndicators)
      .where(inArray(contextIndicators.id, insertedIds));
  }
  await client.end();
});

describe("getCompleteContextIndicatorsWithDb", () => {
  it("returns the fully-covered indicator and omits the partial one", async () => {
    const result = await getCompleteContextIndicatorsWithDb(db);
    const ids = result.map((r) => r.indicatorId);

    expect(ids).toContain(COMPLETE_ID);
    expect(ids).not.toContain(PARTIAL_ID);

    const complete = result.find((r) => r.indicatorId === COMPLETE_ID)!;
    for (const borough of FIVE) {
      expect(complete.valuesByBorough[borough]).not.toBeUndefined();
    }
  });
});
