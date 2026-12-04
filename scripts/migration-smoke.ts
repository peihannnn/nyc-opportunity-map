import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";

import postgres from "postgres";

import { loadEnvLocal } from "../lib/db/client";

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);
const SENTINEL_ID = "00000000-0000-4000-8000-000000000001";

function localDatabaseUrl(): URL {
  loadEnvLocal();
  const value = process.env.DATABASE_URL;
  if (!value) {
    throw new Error("DATABASE_URL is required for the migration smoke test.");
  }

  const url = new URL(value);
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(
      "Migration smoke tests refuse non-local DATABASE_URL hosts. Use an isolated local Supabase database.",
    );
  }
  return url;
}

function migrationFiles(): string[] {
  const directory = resolve(process.cwd(), "supabase/migrations");
  return readdirSync(directory)
    .filter((name) => /^\d+.*\.sql$/.test(name))
    .sort()
    .map((name) => resolve(directory, name));
}

async function applyFiles(
  sql: ReturnType<typeof postgres>,
  files: string[],
): Promise<void> {
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    await sql.unsafe(source);
  }
}

async function installSupabasePolicyShim(
  sql: ReturnType<typeof postgres>,
): Promise<void> {
  await sql.unsafe(`
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE OR REPLACE FUNCTION auth.jwt()
    RETURNS jsonb
    LANGUAGE sql
    STABLE
    AS $$
      SELECT COALESCE(
        NULLIF(current_setting('request.jwt.claims', true), ''),
        '{}'
      )::jsonb
    $$;
  `);
}

async function createDatabase(
  admin: ReturnType<typeof postgres>,
  name: string,
): Promise<void> {
  await admin.unsafe(`CREATE DATABASE "${name}"`);
}

async function dropDatabase(
  admin: ReturnType<typeof postgres>,
  name: string,
): Promise<void> {
  await admin.unsafe(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${name}' AND pid <> pg_backend_pid()`,
  );
  await admin.unsafe(`DROP DATABASE IF EXISTS "${name}"`);
}

async function main(): Promise<void> {
  const baseUrl = localDatabaseUrl();
  const suffix = randomBytes(5).toString("hex");
  const cleanName = `opportunity_ci_clean_${suffix}`;
  const upgradeName = `opportunity_ci_upgrade_${suffix}`;
  const adminUrl = new URL(baseUrl);
  adminUrl.pathname = "/postgres";
  const admin = postgres(adminUrl.toString(), { max: 1 });
  const files = migrationFiles();

  if (files.length === 0) {
    throw new Error("No SQL migrations found.");
  }

  try {
    await createDatabase(admin, cleanName);
    await createDatabase(admin, upgradeName);

    const cleanUrl = new URL(baseUrl);
    cleanUrl.pathname = `/${cleanName}`;
    const clean = postgres(cleanUrl.toString(), { max: 1 });
    try {
      await installSupabasePolicyShim(clean);
      await applyFiles(clean, files);
      const [state] = await clean<
        { entries: string; rls: boolean; policies: string }[]
      >`
        SELECT
          to_regclass('public.entries')::text AS entries,
          c.relrowsecurity AS rls,
          (SELECT count(*)::text FROM pg_policies WHERE tablename = 'entries') AS policies
        FROM pg_class c
        WHERE c.oid = 'public.entries'::regclass
      `;
      if (
        state?.entries !== "entries" ||
        !state.rls ||
        state.policies !== "4"
      ) {
        throw new Error("Clean migration verification failed.");
      }
    } finally {
      await clean.end();
    }

    const upgradeUrl = new URL(baseUrl);
    upgradeUrl.pathname = `/${upgradeName}`;
    const upgrade = postgres(upgradeUrl.toString(), { max: 1 });
    try {
      await installSupabasePolicyShim(upgrade);
      await applyFiles(upgrade, files.slice(0, 2));
      await upgrade`
        INSERT INTO entries (
          id, program_name, organization_name, description, category,
          stage_eligibility, cost_classification, borough, website_url,
          source_org_name, source_url, last_verified_at
        ) VALUES (
          ${SENTINEL_ID}, 'Migration sentinel', 'CI', 'Must survive upgrade',
          'Career-Readiness Programs', ARRAY['High School'], 'Free', 'Citywide',
          'https://example.org/program', 'CI', 'https://example.org/source', now()
        )
      `;
      await applyFiles(upgrade, files.slice(2));
      const [sentinel] = await upgrade<
        { description: string; applicationStatus: string }[]
      >`
        SELECT description, application_status AS "applicationStatus"
        FROM entries
        WHERE id = ${SENTINEL_ID}
      `;
      if (
        sentinel?.description !== "Must survive upgrade" ||
        sentinel.applicationStatus !== "Not confirmed"
      ) {
        throw new Error("Upgrade migration did not preserve the sentinel row.");
      }
    } finally {
      await upgrade.end();
    }

    console.log(
      `Migration smoke test passed: ${files.length} ordered migrations; clean initialization and existing-row upgrade verified.`,
    );
  } finally {
    await dropDatabase(admin, cleanName);
    await dropDatabase(admin, upgradeName);
    await admin.end();
  }
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Migration smoke test failed: ${message}`);
  process.exitCode = 1;
});
