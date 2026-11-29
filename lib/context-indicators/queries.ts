import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

import { contextIndicators, type ContextIndicator } from "@/lib/db/schema";

import { selectCompleteIndicators, type CompleteIndicator } from "./coverage";

/**
 * Query layer for Context Indicators on the Comparison View.
 *
 * Follows the same injected-client pattern as `lib/entries/queries.ts`: the
 * `db` handle is passed in, so this module has NO runtime dependency on a
 * database client and is usable from the Next.js server, `tsx`, and Vitest.
 *
 * The complete-borough coverage rule (Requirement 3.4) lives in the pure
 * `selectCompleteIndicators` helper; this function just reads every row and
 * defers to it.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type IndicatorsDb = PostgresJsDatabase<any>;

export type { CompleteIndicator };

/**
 * Fetch all context indicators and return only those covering all five
 * boroughs, grouped by `indicator_id`. Pure read; performs no writes.
 */
export async function getCompleteContextIndicatorsWithDb(
  db: IndicatorsDb,
): Promise<CompleteIndicator[]> {
  const rows: ContextIndicator[] = await db.select().from(contextIndicators);
  return selectCompleteIndicators(rows);
}
