import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { loadEnvLocal } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { parseDycdSyepSnapshot } from "./adapters/dycd-syep";
import { captureAndStoreSource } from "./capture";
import { captureSourceCandidate } from "./pipeline";
import { closeListing, publishCandidate, rejectCandidate } from "./publication";

loadEnvLocal();
const configuredUrl = process.env.DATABASE_URL;
if (!configuredUrl) throw new Error("DATABASE_URL is required.");
const baseUrl = new URL(configuredUrl);
if (!["127.0.0.1", "localhost", "::1"].includes(baseUrl.hostname)) {
  throw new Error("Publication integration tests require local Postgres.");
}

const databaseName = `opportunity_publication_${randomBytes(5).toString("hex")}`;
const adminUrl = new URL(baseUrl);
adminUrl.pathname = "/postgres";
const cluster = postgres(adminUrl.toString(), { max: 1 });
const testUrl = new URL(baseUrl);
testUrl.pathname = `/${databaseName}`;
let sql: ReturnType<typeof postgres>;

beforeAll(async () => {
  await cluster.unsafe(`CREATE DATABASE "${databaseName}"`);
  sql = postgres(testUrl.toString(), { max: 1 });
  await sql.unsafe(`
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
    $$;
  `);
  const directory = resolve(process.cwd(), "supabase/migrations");
  for (const name of readdirSync(directory)
    .filter((item) => /^\d+.*\.sql$/.test(item))
    .sort()) {
    await sql.unsafe(readFileSync(resolve(directory, name), "utf8"));
  }
  await sql.unsafe("GRANT SELECT ON entries TO anon, authenticated");
});

afterAll(async () => {
  if (sql) await sql.end();
  await cluster.unsafe(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${databaseName}' AND pid <> pg_backend_pid()`,
  );
  await cluster.unsafe(`DROP DATABASE IF EXISTS "${databaseName}"`);
  await cluster.end();
});

describe("atomic candidate publication", () => {
  it("stores one immutable snapshot per source/content hash", async () => {
    const sourceId = randomUUID();
    const canonicalUrl = `https://example.org/capture/${sourceId}`;
    await sql`
      INSERT INTO source_registry (id, name, adapter_key, canonical_url)
      VALUES (${sourceId}, 'Capture source', 'dycd-syep', ${canonicalUrl})
    `;
    const source: schema.SourceRegistry = {
      id: sourceId,
      name: "Capture source",
      adapterKey: "dycd-syep",
      canonicalUrl,
      active: true,
      reviewCadenceDays: 30,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const fetcher = async () =>
      new Response("official content", {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    const database = drizzle(sql, { schema });
    const first = await captureAndStoreSource(database, source, {
      fetcher: fetcher as typeof fetch,
    });
    const second = await captureAndStoreSource(database, source, {
      fetcher: fetcher as typeof fetch,
    });
    expect(second.id).toBe(first.id);
    const count = await sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM source_snapshots WHERE source_id = ${sourceId}
    `;
    expect(count[0]?.count).toBe(1);

    await expect(sql`
      INSERT INTO source_snapshots (
        source_id, requested_url, content_hash, body, fetch_status
      ) VALUES (
        ${sourceId}, ${canonicalUrl}, ${first.contentHash},
        'duplicate body', 'captured'
      )
    `).rejects.toMatchObject({ code: "23505" });
  });

  it("returns one snapshot when ordinary captures race, while per-fetch captures repeat", async () => {
    const sourceId = randomUUID();
    const canonicalUrl = `https://example.org/race/${sourceId}`;
    await sql`
      INSERT INTO source_registry (id, name, adapter_key, canonical_url)
      VALUES (${sourceId}, 'Race source', 'dycd-syep', ${canonicalUrl})
    `;
    const source: schema.SourceRegistry = {
      id: sourceId,
      name: "Race source",
      adapterKey: "dycd-syep",
      canonicalUrl,
      active: true,
      reviewCadenceDays: 30,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const fetcher = (async () =>
      new Response("same content", {
        status: 200,
        headers: { "content-type": "text/html" },
      })) as typeof fetch;
    const parallel = postgres(testUrl.toString(), { max: 2 });
    const database = drizzle(parallel, { schema });
    let first: schema.SourceSnapshot;
    let second: schema.SourceSnapshot;
    try {
      [first, second] = await Promise.all([
        captureAndStoreSource(database, source, { fetcher }),
        captureAndStoreSource(database, source, { fetcher }),
      ]);
    } finally {
      await parallel.end();
    }
    expect(second.id).toBe(first.id);
    const ordinaryCount = await sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM source_snapshots WHERE source_id = ${sourceId}
    `;
    expect(ordinaryCount[0]?.count).toBe(1);

    const sequentialDatabase = drizzle(sql, { schema });
    const perFetchFirst = await captureAndStoreSource(
      sequentialDatabase,
      source,
      {
        fetcher,
        snapshotPerFetch: true,
      },
    );
    const perFetchSecond = await captureAndStoreSource(
      sequentialDatabase,
      source,
      {
        fetcher,
        snapshotPerFetch: true,
      },
    );
    expect(perFetchSecond.id).not.toBe(perFetchFirst.id);
    const perFetchCount = await sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM source_snapshots
      WHERE source_id = ${sourceId} AND snapshot_per_fetch = true
    `;
    expect(perFetchCount[0]?.count).toBe(2);
  });

  it("runs the registered adapter from capture through a review candidate", async () => {
    const sourceId = randomUUID();
    const canonicalUrl = `https://example.org/pipeline/${sourceId}`;
    await sql`
      INSERT INTO source_registry (id, name, adapter_key, canonical_url)
      VALUES (${sourceId}, 'Pipeline source', 'dycd-syep', ${canonicalUrl})
    `;
    const source: schema.SourceRegistry = {
      id: sourceId,
      name: "Pipeline source",
      adapterKey: "dycd-syep",
      canonicalUrl,
      active: true,
      reviewCadenceDays: 30,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const body = readFileSync(
      resolve(
        process.cwd(),
        "data/fixtures/intelligence/dycd-syep-baseline.html",
      ),
      "utf8",
    );
    const database = drizzle(sql, { schema });
    const result = await captureSourceCandidate(database, source, null, {
      fetcher: (async () =>
        new Response(body, {
          status: 200,
          headers: { "content-type": "text/html" },
        })) as typeof fetch,
    });

    expect(result.snapshot.fetchStatus).toBe("captured");
    expect(result.candidate).toMatchObject({
      classification: "new",
      reviewStatus: "pending",
    });
  });

  it("keeps operational tables curator-only through real RLS roles", async () => {
    const sourceId = randomUUID();
    await sql`
      INSERT INTO source_registry (id, name, adapter_key, canonical_url)
      VALUES (${sourceId}, 'RLS source', 'dycd-syep', ${`https://example.org/rls/${sourceId}`})
    `;
    const nonCurator = postgres(testUrl.toString(), { max: 1 });
    try {
      await nonCurator`SELECT set_config('request.jwt.claims', '{"app_metadata":{},"user_metadata":{"role":"curator"}}', false)`;
      await nonCurator.unsafe("SET ROLE authenticated");
      expect(
        await nonCurator`SELECT id FROM source_registry WHERE id = ${sourceId}`,
      ).toEqual([]);
      await expect(
        nonCurator`
          INSERT INTO source_registry (name, adapter_key, canonical_url)
          VALUES ('Denied', 'dycd-syep', 'https://example.org/denied')
        `,
      ).rejects.toMatchObject({ code: "42501" });
    } finally {
      await nonCurator.unsafe("RESET ROLE");
      await nonCurator.end();
    }

    const curator = postgres(testUrl.toString(), { max: 1 });
    try {
      await curator`SELECT set_config('request.jwt.claims', '{"app_metadata":{"role":"curator"}}', false)`;
      await curator.unsafe("SET ROLE authenticated");
      const visible = await curator<{ id: string }[]>`
        SELECT id FROM source_registry WHERE id = ${sourceId}
      `;
      expect(visible).toEqual([{ id: sourceId }]);
    } finally {
      await curator.unsafe("RESET ROLE");
      await curator.end();
    }
  });

  it("publishes a new candidate once and exposes only its safe event to anon", async () => {
    const fixture = parseFixture("dycd-syep-baseline.html");
    const candidateId = await insertCandidate(fixture, "new");
    const reviewerId = randomUUID();
    const first = await publishCandidate(sql, candidateId, reviewerId);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.idempotent).toBe(false);
    const second = await publishCandidate(sql, candidateId, reviewerId);
    expect(second).toEqual({ ...first, idempotent: true });

    const anon = postgres(testUrl.toString(), { max: 1 });
    try {
      await anon`SELECT set_config('request.jwt.claims', '{"role":"anon"}', false)`;
      await anon.unsafe("SET ROLE anon");
      const events = await anon<{ id: string; summary: string }[]>`
        SELECT id, public_summary AS summary FROM opportunity_events
      `;
      expect(events).toHaveLength(1);
      expect(events[0]?.summary).toContain("newly verified");
      await expect(anon`SELECT id FROM source_snapshots`).rejects.toMatchObject(
        { code: "42501" },
      );

      await sql`UPDATE entries SET hidden = true WHERE id = ${first.entryId}`;
      expect(await anon`SELECT id FROM opportunity_events`).toEqual([]);
      await sql`UPDATE entries SET hidden = false, retired = true WHERE id = ${first.entryId}`;
      expect(await anon`SELECT id FROM opportunity_events`).toEqual([]);
      await sql`
        UPDATE entries
        SET retired = false, application_status = 'Closed'
        WHERE id = ${first.entryId}
      `;
      expect(await anon`SELECT id FROM opportunity_events`).toEqual([]);
      await sql`
        UPDATE entries
        SET application_status = 'Open'
        WHERE id = ${first.entryId}
      `;
    } finally {
      await anon.unsafe("RESET ROLE");
      await anon.end();
    }
  });

  it("rolls back the Entry when event publication fails", async () => {
    const fixture = parseFixture("dycd-syep-baseline.html");
    const candidateId = await insertCandidate(fixture, "new");
    const before = await sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM entries
    `;
    await sql.unsafe(`
      CREATE FUNCTION reject_test_event() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'synthetic event failure';
      END;
      $$;
      CREATE TRIGGER reject_test_event
      BEFORE INSERT ON opportunity_events
      FOR EACH ROW EXECUTE FUNCTION reject_test_event();
    `);

    await expect(
      publishCandidate(sql, candidateId, randomUUID()),
    ).rejects.toThrow("synthetic event failure");
    await sql.unsafe(`
      DROP TRIGGER reject_test_event ON opportunity_events;
      DROP FUNCTION reject_test_event();
    `);

    const state = await sql<
      { entries: number; events: number; status: string }[]
    >`
      SELECT
        (SELECT count(*)::int FROM entries) AS entries,
        (SELECT count(*)::int FROM opportunity_events
         WHERE candidate_id = ${candidateId}) AS events,
        (SELECT review_status FROM opportunity_candidates
         WHERE id = ${candidateId}) AS status
    `;
    expect(state[0]).toEqual({
      entries: before[0]?.count,
      events: 0,
      status: "pending",
    });
  });

  it("blocks snapshot mutation and stale candidates", async () => {
    const baseline = parseFixture("dycd-syep-baseline.html");
    const baselineCandidateId = await insertCandidate(baseline, "new");
    const baselinePublication = await publishCandidate(
      sql,
      baselineCandidateId,
      randomUUID(),
    );
    expect(baselinePublication.ok).toBe(true);
    if (!baselinePublication.ok) return;

    const snapshot = await sql<
      { id: string }[]
    >`SELECT id FROM source_snapshots LIMIT 1`;
    await expect(
      sql`UPDATE source_snapshots SET body = 'changed' WHERE id = ${snapshot[0]?.id}`,
    ).rejects.toMatchObject({ code: "55000" });

    const entry = await sql<{ id: string; updatedAt: string }[]>`
      SELECT id, updated_at AS "updatedAt" FROM entries
      WHERE id = ${baselinePublication.entryId}
    `;
    const fixture = parseFixture("dycd-syep-changed.html");
    const candidateId = await insertCandidate(
      fixture,
      "updated",
      entry[0]?.id,
      entry[0]?.updatedAt,
      {
        application_deadline: {
          before: "2030-03-15T21:00:00.000Z",
          after: "2030-03-22T21:00:00.000Z",
        },
      },
    );
    await sql`UPDATE entries SET updated_at = updated_at + interval '1 second' WHERE id = ${entry[0]?.id}`;
    const result = await publishCandidate(sql, candidateId, randomUUID());
    expect(result).toEqual({ ok: false, reason: "stale_candidate" });
    const events = await sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM opportunity_events WHERE candidate_id = ${candidateId}
    `;
    expect(events[0]?.count).toBe(0);
  });

  it("records rejection audit history and prevents later publication", async () => {
    const fixture = parseFixture("dycd-syep-baseline.html");
    const candidateId = await insertCandidate(fixture, "new");
    const reviewerId = randomUUID();
    expect(
      await rejectCandidate(
        sql,
        candidateId,
        reviewerId,
        "Evidence is ambiguous.",
      ),
    ).toBe(true);
    const audit = await sql<
      { status: string; reviewerId: string; note: string; reviewedAt: string }[]
    >`
      SELECT review_status AS status, reviewer_id AS "reviewerId",
             review_note AS note, reviewed_at AS "reviewedAt"
      FROM opportunity_candidates WHERE id = ${candidateId}
    `;
    expect(audit[0]).toMatchObject({
      status: "rejected",
      reviewerId,
      note: "Evidence is ambiguous.",
    });
    expect(typeof audit[0]?.reviewedAt).toBe("string");
    expect(await publishCandidate(sql, candidateId, reviewerId)).toEqual({
      ok: false,
      reason: "not_publishable",
    });
  });

  it("rejects schema version 2 source candidates before publishing", async () => {
    const fixture = parseFixture("dycd-syep-baseline.html");
    const candidateId = await insertCandidate(fixture, "new");
    await sql`
      UPDATE opportunity_candidates
      SET normalized_data = ${JSON.stringify({
        schemaVersion: 2,
        sourceKind: "jobs-nyc",
        sourceKey: "test-posting",
        fields: { title: "Source-only posting" },
      })}::jsonb
      WHERE id = ${candidateId}
    `;
    const before = await sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM entries
    `;
    expect(await publishCandidate(sql, candidateId, randomUUID())).toEqual({
      ok: false,
      reason: "not_publishable",
    });
    const state = await sql<
      { count: number; events: number; status: string }[]
    >`
      SELECT
        (SELECT count(*)::int FROM entries) AS count,
        (SELECT count(*)::int FROM opportunity_events WHERE candidate_id = ${candidateId}) AS events,
        (SELECT review_status FROM opportunity_candidates WHERE id = ${candidateId}) AS status
    `;
    expect(state[0]).toEqual({
      count: before[0]?.count,
      events: 0,
      status: "pending",
    });
  });

  describe("schema-v2 source candidates", () => {
    const jobFields = (overrides: Record<string, unknown> = {}) => ({
      job_id: "900001",
      agency: "DEPT OF EXAMPLE",
      business_title: "Program Aide",
      career_level: "Entry-Level",
      pay: { from: 42000, to: 52000, frequency: "Annual" },
      employment_type: "F",
      work_location: "Brooklyn Floating Staff",
      post_until: "2099-12-31",
      to_apply: 'Click the "Apply Now" button.',
      hours_shift: null,
      job_description: "Assist the program team with daily operations.",
      ...overrides,
    });

    async function insertV2(
      fields: Record<string, unknown>,
      classification: "new" | "updated" | "closed",
      fieldDiff: Record<string, unknown> = {},
      extracted?: unknown,
    ): Promise<string> {
      const id = await insertCandidate(
        parseFixture("dycd-syep-baseline.html"),
        classification,
      );
      await sql`
        UPDATE opportunity_candidates
        SET normalized_data = ${JSON.stringify({
          schemaVersion: 2,
          sourceKind: "jobs-nyc",
          sourceKey: String(fields.job_id),
          fields,
          ...(extracted ? { extracted } : {}),
        })}::jsonb,
        evidence = '{}'::jsonb,
        field_diff = ${JSON.stringify(fieldDiff)}::jsonb
        WHERE id = ${id}
      `;
      return id;
    }

    it("publishes a mappable Jobs NYC candidate with evidence-backed fields", async () => {
      const id = await insertV2(
        jobFields(),
        "new",
        {},
        {
          fields: {
            minimum_age: {
              value: 18,
              evidence_quote: "at least 18 years old",
              source_field: "minimum_qual_requirements",
            },
          },
        },
      );
      const result = await publishCandidate(sql, id, randomUUID());
      expect(result).toMatchObject({ ok: true, idempotent: false });
      const rows = await sql<
        {
          borough: string;
          cost: string;
          notes: string | null;
          url: string;
          event: string;
        }[]
      >`
        SELECT e.borough, e.cost_classification AS cost,
               e.eligibility_notes AS notes, e.source_url AS url,
               ev.event_type AS event
        FROM opportunity_events ev JOIN entries e ON e.id = ev.entry_id
        WHERE ev.candidate_id = ${id}
      `;
      expect(rows[0]).toMatchObject({
        borough: "Brooklyn",
        cost: "Paid",
        event: "newly_verified",
      });
      expect(rows[0]?.notes).toContain("Minimum age: 18");
      expect(rows[0]?.url).toContain("job_id=900001");
      const again = await publishCandidate(sql, id, randomUUID());
      expect(again).toMatchObject({ ok: true, idempotent: true });
    });

    it("updates the same entry for a later candidate of the same posting", async () => {
      const first = await insertV2(jobFields({ job_id: "900002" }), "new");
      const a = await publishCandidate(sql, first, randomUUID());
      const second = await insertV2(
        jobFields({ job_id: "900002", post_until: "2099-11-30" }),
        "updated",
        { post_until: { before: "2099-12-31", after: "2099-11-30" } },
      );
      const b = await publishCandidate(sql, second, randomUUID());
      expect(a.ok && b.ok && a.entryId === b.entryId).toBe(true);
      const count = await sql<{ count: number }[]>`
        SELECT count(*)::int AS count FROM entries WHERE source_url LIKE '%job_id=900002'
      `;
      expect(count[0]?.count).toBe(1);
      const event = await sql<{ event_type: string }[]>`
        SELECT event_type FROM opportunity_events WHERE candidate_id = ${second}
      `;
      expect(event[0]?.event_type).toBe("deadline_changed");
    });

    it("publishes with a curator-chosen borough and records the choice", async () => {
      const id = await insertV2(
        jobFields({ job_id: "900010", work_location: "255 Greenwich Street" }),
        "new",
      );
      expect(await publishCandidate(sql, id, randomUUID())).toEqual({
        ok: false,
        reason: "not_publishable",
      });
      const result = await publishCandidate(sql, id, randomUUID(), {
        boroughOverride: "Manhattan",
      });
      expect(result).toMatchObject({ ok: true });
      const rows = await sql<{ borough: string; overrides: unknown }[]>`
        SELECT e.borough,
               c.normalized_data->'publication'->'curatorOverrides' AS overrides
        FROM opportunity_candidates c
        JOIN opportunity_events ev ON ev.candidate_id = c.id
        JOIN entries e ON e.id = ev.entry_id
        WHERE c.id = ${id}
      `;
      expect(rows[0]).toEqual({
        borough: "Manhattan",
        overrides: { borough: "Manhattan" },
      });
    });

    it("closing a published posting removes it from public listings", async () => {
      const published = await insertV2(jobFields({ job_id: "900011" }), "new");
      const first = await publishCandidate(sql, published, randomUUID());
      expect(first.ok).toBe(true);
      const closed = await insertV2(jobFields({ job_id: "900011" }), "closed");
      expect(await publishCandidate(sql, closed, randomUUID())).toEqual({
        ok: false,
        reason: "not_publishable",
      });
      const result = await closeListing(sql, closed, randomUUID());
      expect(result).toEqual({
        ok: true,
        closedEntryId: first.ok ? first.entryId : null,
      });
      const entry = await sql<{ status: string }[]>`
        SELECT application_status AS status FROM entries
        WHERE id = ${first.ok ? first.entryId : null}
      `;
      expect(entry[0]?.status).toBe("Closed");
      const review = await sql<{ status: string }[]>`
        SELECT review_status AS status FROM opportunity_candidates WHERE id = ${closed}
      `;
      expect(review[0]?.status).toBe("approved");
      // A second close is refused: the candidate is no longer pending.
      expect(await closeListing(sql, closed, randomUUID())).toEqual({
        ok: false,
        reason: "not_closable",
      });
    });

    it("closing a never-published posting just clears it from the queue", async () => {
      const closed = await insertV2(jobFields({ job_id: "900012" }), "closed");
      expect(await closeListing(sql, closed, randomUUID())).toEqual({
        ok: true,
        closedEntryId: null,
      });
    });

    it("refuses to close a candidate that is not a closure", async () => {
      const open = await insertV2(jobFields({ job_id: "900013" }), "new");
      expect(await closeListing(sql, open, randomUUID())).toEqual({
        ok: false,
        reason: "not_closable",
      });
    });

    it("refuses a candidate that cannot be mapped honestly", async () => {
      const id = await insertV2(
        jobFields({
          job_id: "900003",
          work_location: "Queens-SI Floating Staff",
        }),
        "new",
      );
      expect(await publishCandidate(sql, id, randomUUID())).toEqual({
        ok: false,
        reason: "not_publishable",
      });
      const count = await sql<{ count: number }[]>`
        SELECT count(*)::int AS count FROM entries WHERE source_url LIKE '%job_id=900003'
      `;
      expect(count[0]?.count).toBe(0);
    });
  });
});

async function insertCandidate(
  fixture: ReturnType<typeof parseFixture>,
  classification: "new" | "updated" | "closed",
  matchedEntryId: string | null = null,
  baseEntryUpdatedAt: string | null = null,
  fieldDiff: Record<string, unknown> = {},
): Promise<string> {
  const sourceId = randomUUID();
  const snapshotId = randomUUID();
  const candidateId = randomUUID();
  await sql`
    INSERT INTO source_registry (id, name, adapter_key, canonical_url)
    VALUES (${sourceId}, 'Synthetic Official Source', 'dycd-syep', ${`https://example.org/source/${sourceId}`})
  `;
  await sql`
    INSERT INTO source_snapshots (
      id, source_id, requested_url, final_url, http_status, content_type,
      content_hash, body, fetch_status
    ) VALUES (
      ${snapshotId}, ${sourceId}, 'https://example.org/source',
      'https://example.org/source', 200, 'text/html', ${randomBytes(32).toString("hex")},
      'synthetic captured body', 'captured'
    )
  `;
  await sql`
    INSERT INTO opportunity_candidates (
      id, snapshot_id, matched_entry_id, base_entry_updated_at, classification,
      normalized_fingerprint, normalized_data, evidence, field_diff
    ) VALUES (
      ${candidateId}, ${snapshotId}, ${matchedEntryId}, ${baseEntryUpdatedAt},
      ${classification}, ${fixture.fingerprint}, ${JSON.stringify(fixture.candidate)}::jsonb,
      ${JSON.stringify(fixture.evidence)}::jsonb, ${JSON.stringify(fieldDiff)}::jsonb
    )
  `;
  return candidateId;
}

function parseFixture(name: string) {
  const body = readFileSync(
    resolve(process.cwd(), "data/fixtures/intelligence", name),
    "utf8",
  );
  const parsed = parseDycdSyepSnapshot({
    id: randomUUID(),
    body,
    fetchStatus: "captured",
  });
  if (!parsed.valid) throw new Error(parsed.errors.join(", "));
  return parsed;
}
