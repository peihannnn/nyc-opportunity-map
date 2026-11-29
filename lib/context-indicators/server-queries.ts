import "server-only";

import { db as appDb } from "@/lib/db";

import {
  getCompleteContextIndicatorsWithDb,
  type CompleteIndicator,
} from "./queries";

/**
 * Production entry point for Context Indicators on the Comparison View.
 *
 * Binds the protected application database client to the guard-free query. Like
 * `lib/entries/server-queries.ts`, its `server-only` import (plus the one in
 * `@/lib/db`) keeps the privileged connection out of any client bundle. Server
 * Components call this; tests/scripts call `getCompleteContextIndicatorsWithDb`
 * with the guard-free client instead.
 */
export async function getCompleteContextIndicators(): Promise<
  CompleteIndicator[]
> {
  return getCompleteContextIndicatorsWithDb(appDb);
}

export type { CompleteIndicator };
