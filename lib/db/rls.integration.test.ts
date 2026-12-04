import { randomUUID } from "node:crypto";

import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { loadEnvLocal } from "./client";

loadEnvLocal();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required for RLS integration tests.");
}
const localConnectionString: string = connectionString;

const databaseUrl = new URL(localConnectionString);
if (!["127.0.0.1", "localhost", "::1"].includes(databaseUrl.hostname)) {
  throw new Error(
    "RLS integration tests refuse to run against a non-local database.",
  );
}

const admin = postgres(localConnectionString, { max: 1 });
const publicId = randomUUID();
const hiddenId = randomUUID();
const retiredId = randomUUID();
const curatorInsertId = randomUUID();
const marker = `RLS_M0_${randomUUID()}`;

async function insertFixture(
  id: string,
  state: { hidden?: boolean; retired?: boolean } = {},
): Promise<void> {
  await admin`
    INSERT INTO entries (
      id, program_name, organization_name, description, category,
      stage_eligibility, cost_classification, borough, website_url,
      source_org_name, source_url, last_verified_at, hidden, retired
    ) VALUES (
      ${id}, ${`RLS fixture ${id}`}, 'CI', 'RLS integration fixture',
      'Career-Readiness Programs', ARRAY['High School'], 'Free', 'Citywide',
      'https://example.org/program', ${marker}, 'https://example.org/source',
      now(), ${state.hidden ?? false}, ${state.retired ?? false}
    )
  `;
}

async function roleClient(
  role: "anon" | "authenticated",
  claims: Record<string, unknown>,
): Promise<ReturnType<typeof postgres>> {
  const sql = postgres(localConnectionString, { max: 1 });
  await sql`SELECT set_config('request.jwt.claims', ${JSON.stringify(claims)}, false)`;
  await sql.unsafe(`SET ROLE ${role}`);
  const [identity] = await sql<{ currentUser: string }[]>`
    SELECT current_user AS "currentUser"
  `;
  expect(identity?.currentUser).toBe(role);
  return sql;
}

async function closeRoleClient(
  sql: ReturnType<typeof postgres>,
): Promise<void> {
  await sql.unsafe("RESET ROLE");
  await sql.end();
}

beforeAll(async () => {
  await insertFixture(publicId);
  await insertFixture(hiddenId, { hidden: true });
  await insertFixture(retiredId, { retired: true });
});

afterAll(async () => {
  await admin`DELETE FROM entries WHERE source_org_name = ${marker}`;
  await admin.end();
});

describe("entries RLS with real database roles", () => {
  it("allows anon to read only public entries and denies writes", async () => {
    const sql = await roleClient("anon", { role: "anon" });
    try {
      const rows = await sql<{ id: string }[]>`
        SELECT id FROM entries WHERE id IN (${publicId}, ${hiddenId}, ${retiredId})
      `;
      expect(rows.map((row) => row.id)).toEqual([publicId]);

      await expect(
        sql`
          INSERT INTO entries (
            program_name, organization_name, description, category,
            stage_eligibility, cost_classification, borough, website_url,
            source_org_name, source_url, last_verified_at
          ) VALUES (
            'Denied anon write', 'CI', 'Must fail', 'Career-Readiness Programs',
            ARRAY['High School'], 'Free', 'Citywide', 'https://example.org/program',
            ${marker}, 'https://example.org/source', now()
          )
        `,
      ).rejects.toMatchObject({ code: "42501" });
    } finally {
      await closeRoleClient(sql);
    }
  });

  it("denies a non-curator even when user_metadata claims curator", async () => {
    const sql = await roleClient("authenticated", {
      role: "authenticated",
      app_metadata: {},
      user_metadata: { role: "curator" },
    });
    try {
      const rows = await sql<{ id: string }[]>`
        SELECT id FROM entries WHERE id IN (${publicId}, ${hiddenId}, ${retiredId})
      `;
      expect(rows).toEqual([]);

      const update = await sql`
        UPDATE entries SET description = 'Denied' WHERE id = ${publicId}
      `;
      expect(update.count).toBe(0);

      await expect(
        sql`
          INSERT INTO entries (
            program_name, organization_name, description, category,
            stage_eligibility, cost_classification, borough, website_url,
            source_org_name, source_url, last_verified_at
          ) VALUES (
            'Denied non-curator write', 'CI', 'Must fail',
            'Career-Readiness Programs', ARRAY['High School'], 'Free', 'Citywide',
            'https://example.org/program', ${marker},
            'https://example.org/source', now()
          )
        `,
      ).rejects.toMatchObject({ code: "42501" });
    } finally {
      await closeRoleClient(sql);
    }
  });

  it("allows a curator authorized by trusted app_metadata to read and write", async () => {
    const sql = await roleClient("authenticated", {
      role: "authenticated",
      app_metadata: { role: "curator" },
      user_metadata: {},
    });
    try {
      const rows = await sql<{ id: string }[]>`
        SELECT id FROM entries WHERE id IN (${publicId}, ${hiddenId}, ${retiredId})
        ORDER BY id
      `;
      expect(rows.map((row) => row.id).sort()).toEqual(
        [publicId, hiddenId, retiredId].sort(),
      );

      await sql`
        INSERT INTO entries (
          id, program_name, organization_name, description, category,
          stage_eligibility, cost_classification, borough, website_url,
          source_org_name, source_url, last_verified_at
        ) VALUES (
          ${curatorInsertId}, 'Allowed curator write', 'CI', 'Allowed',
          'Career-Readiness Programs', ARRAY['High School'], 'Free', 'Citywide',
          'https://example.org/program', ${marker}, 'https://example.org/source', now()
        )
      `;
      const inserted = await sql<{ id: string }[]>`
        SELECT id FROM entries WHERE id = ${curatorInsertId}
      `;
      expect(inserted).toEqual([{ id: curatorInsertId }]);
    } finally {
      await closeRoleClient(sql);
    }
  });
});
