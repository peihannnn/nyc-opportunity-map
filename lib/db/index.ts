import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

/**
 * Server-only Drizzle database client.
 *
 * IMPORTANT: This module must NEVER be imported into a Client Component.
 * It opens a direct postgres-js connection to Supabase Postgres using the
 * `DATABASE_URL` secret, which must never be exposed to the browser. Import
 * it only from Server Components, Route Handlers, Server Actions, and scripts.
 *
 * The `server-only` import above makes any accidental import from a Client
 * Component fail at build time. The runtime guard below additionally throws if
 * the module is ever evaluated in a browser environment, surfacing accidental
 * client imports immediately.
 */

if (typeof window !== "undefined") {
  throw new Error(
    "lib/db must not be imported into client-side code. It is server-only and holds a privileged database connection.",
  );
}

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. Define it in .env.local (loaded automatically by Next.js) before using the database client.",
  );
}

// postgres-js connection. A single client is reused across the module.
// prepare: false keeps this working behind a transaction-mode connection
// pooler (for example Supabase's, which serverless hosts must use); it has no
// effect on correctness against a direct connection.
const client = postgres(connectionString, { prepare: false });

export const db = drizzle(client);
