import "server-only";

import { db as appDb } from "@/lib/db";
import type { Entry } from "@/lib/db/schema";

import {
  getEntriesWithDb,
  getLastUpdatedWithDb,
  type EntryFilters,
} from "./queries";

/**
 * Production entry point for the directory query layer.
 *
 * This module is the ONLY place that binds the public query logic to the
 * protected application database client. Its first line is `import "server-only"`,
 * and the client it imports (`@/lib/db`, i.e. `lib/db/index.ts`) carries its own
 * `server-only` guard plus a runtime browser check. Importing this module from a
 * Client Component therefore fails at build time, keeping the privileged
 * `DATABASE_URL` connection out of any client bundle.
 *
 * Server Components, Route Handlers, and Server Actions should call this
 * `getEntries`. Tests and scripts must NOT import this module (its `server-only`
 * import throws outside the Next.js server runtime); they call
 * `getEntriesWithDb` from `./queries` with the guard-free client instead.
 */
export async function getEntries(filters: EntryFilters): Promise<Entry[]> {
  return getEntriesWithDb(appDb, filters);
}

/**
 * Production entry point for the "data last updated" timestamp (Requirement
 * 9.5). Binds the protected application client to `getLastUpdatedWithDb`.
 * Returns the newest `last_verified_at` among public entries, or `null`.
 */
export async function getLastUpdated(): Promise<Date | null> {
  return getLastUpdatedWithDb(appDb);
}

export type { EntryFilters };
