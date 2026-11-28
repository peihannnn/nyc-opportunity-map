import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Kit configuration for the drizzle-kit CLI (generate / migrate).
 *
 * The CLI runs OUTSIDE the Next.js runtime, so it does not pick up `.env.local`
 * automatically the way the app does. We load it here using Node's built-in
 * env-file loader (no extra dependency) when the file is present. In CI or any
 * environment where DATABASE_URL is already exported, the file may be absent
 * and we simply fall back to the existing process environment.
 *
 * The connection string is read exclusively from the environment — it is never
 * hard-coded here.
 */
if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // .env.local not present; rely on the ambient environment instead.
  }
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    "DATABASE_URL is not set. Export it or define it in .env.local before running drizzle-kit.",
  );
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./supabase/migrations",
  dbCredentials: {
    url: databaseUrl,
  },
});
