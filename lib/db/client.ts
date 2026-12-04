import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

/**
 * Standalone Drizzle client factory for Node contexts OUTSIDE the Next.js
 * runtime — specifically the seed script (`scripts/seed.ts`) and the
 * integration tests that exercise the real local Postgres instance.
 *
 * Why this exists separately from `lib/db/index.ts`:
 *   `lib/db/index.ts` begins with `import "server-only"`, a guard that throws
 *   the moment it is imported outside a React Server Component / Next.js
 *   server bundle. That guard is correct for application code but makes the
 *   module unusable from a plain `tsx` script or from Vitest. This module
 *   provides the same underlying postgres-js + Drizzle connection without the
 *   `server-only` guard so scripts and tests can open a direct connection.
 *
 * It still only ever reads `DATABASE_URL` — the same server-only secret — and
 * must never be imported into client-side code.
 */

export type SeedDb = ReturnType<typeof createDbClient>["db"];

/**
 * Minimal `.env.local` loader.
 *
 * Next.js loads `.env.local` automatically, but a bare `tsx`/Vitest process
 * does not. Rather than add a `dotenv` dependency, this reads `.env.local`
 * from the project root (two levels up from `lib/db/`) and populates any
 * variable that is not already present in `process.env`. Existing environment
 * variables always win, so an explicitly exported `DATABASE_URL` or a value
 * injected via `node --env-file` is never overwritten.
 *
 * Only simple `KEY=VALUE` lines are parsed. Blank lines and `#` comments are
 * ignored. Surrounding single/double quotes on the value are stripped. No
 * secret value is ever logged.
 */
export function loadEnvLocal(): void {
  const envPath = resolve(process.cwd(), ".env.local");
  let contents: string;
  try {
    contents = readFileSync(envPath, "utf8");
  } catch {
    // No .env.local present — rely on whatever is already in process.env.
    return;
  }

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith("#")) {
      continue;
    }
    const eq = line.indexOf("=");
    if (eq === -1) {
      continue;
    }
    const key = line.slice(0, eq).trim();
    if (key.length === 0 || key in process.env) {
      continue;
    }
    let value = line.slice(eq + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

/**
 * Create a Drizzle client bound to `DATABASE_URL`.
 *
 * Loads `.env.local` first (if `DATABASE_URL` is not already set). Returns both
 * the Drizzle `db` handle and the raw postgres-js `client`, so callers can
 * close the connection (`await client.end()`) when a short-lived script or
 * test suite finishes.
 *
 * Throws if `DATABASE_URL` is still unset after attempting to load `.env.local`.
 * The thrown message never includes the connection string.
 */
export function createDbClient(): {
  db: ReturnType<typeof drizzle<typeof schema>>;
  client: ReturnType<typeof postgres>;
} {
  loadEnvLocal();

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Define it in .env.local (or the environment) before connecting to the database.",
    );
  }

  // prepare: false keeps this working behind a transaction-mode connection
  // pooler (for example Supabase's, which serverless hosts must use); it has no
  // effect on correctness against a direct connection.
  const client = postgres(connectionString, { max: 1, prepare: false });
  const db = drizzle(client, { schema });
  return { db, client };
}
