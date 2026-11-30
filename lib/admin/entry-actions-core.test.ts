import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, like, sql } from "drizzle-orm";

import { createDbClient } from "@/lib/db/client";
import { entries } from "@/lib/db/schema";
import { type AuthorizableUser, CURATOR_ROLE } from "@/lib/auth/authorize";
import {
  createEntryCore,
  updateEntryCore,
  type EntryActionDeps,
} from "./entry-actions-core";
import { emptyEntryFormValues, type EntryFormValues } from "./entry-form";

/**
 * Integration tests for the Admin Entry create/update CORE against the real
 * local Postgres via the guard-free client (Task 17.1).
 *
 * Authorization is exercised WITHOUT a real Supabase session: the core takes an
 * injected `getUser` resolver and `isCurator` decision, so a stubbed curator /
 * non-curator is sufficient. This is the approach required because the Curator
 * account is not provisioned yet (Task 16.2 is intentionally pending).
 *
 * Isolation: every row this suite writes carries a unique MARKER prefix in
 * `programName`. `afterAll` deletes exactly those rows, and the suite asserts
 * the pre-existing `entries` count is restored, so it leaves the dev dataset
 * (the 10 seed rows) untouched.
 */

const { db, client } = createDbClient();

// Unique marker so cleanup only ever touches rows this suite created.
const MARKER = `ADMINTEST_${Date.now()}_`;

const curatorUser: AuthorizableUser = {
  app_metadata: { role: CURATOR_ROLE },
  user_metadata: {},
};

const nonCuratorUser: AuthorizableUser = {
  app_metadata: {},
  user_metadata: { role: CURATOR_ROLE }, // user_metadata must NOT grant access
};

/** Deps for an authorized curator. */
const curatorDeps: EntryActionDeps = {
  db,
  getUser: async () => curatorUser,
};

/** Deps for a signed-in non-curator. */
const nonCuratorDeps: EntryActionDeps = {
  db,
  getUser: async () => nonCuratorUser,
};

/** Deps for an unauthenticated request. */
const anonDeps: EntryActionDeps = {
  db,
  getUser: async () => null,
};

function validValues(suffix: string): EntryFormValues {
  return {
    programName: `${MARKER}${suffix}`,
    organizationName: "Test Org",
    description: "Integration test entry.",
    category: "Learning Programs",
    stageEligibility: ["High School"],
    costClassification: "Free",
    borough: "Bronx",
    neighborhood: "",
    latitude: "",
    longitude: "",
    eligibilityNotes: "",
    applicationStatus: "Open",
    deadlineType: "Rolling",
    applicationDeadline: "",
    directNextStepUrl: "https://example.org/program/apply",
    scheduleSummary: "Weekdays after school",
    deliveryFormat: "In person",
    compensationSummary: "$18 per hour",
    tags: ["alpha", "beta"],
    websiteUrl: "https://example.org/program",
    sourceOrgName: "Test Org",
    sourceUrl: "https://example.org/source",
    lastVerifiedAt: "2026-03-01",
  };
}

async function countAll(): Promise<number> {
  const r = await db.select({ c: sql<number>`count(*)::int` }).from(entries);
  return r[0]?.c ?? 0;
}

async function countMarked(): Promise<number> {
  const r = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(entries)
    .where(like(entries.programName, `${MARKER}%`));
  return r[0]?.c ?? 0;
}

let baselineCount = 0;

beforeAll(async () => {
  baselineCount = await countAll();
});

afterAll(async () => {
  // Remove every row this suite created, then confirm the table is back to its
  // pre-test size so no residue is left behind.
  await db.delete(entries).where(like(entries.programName, `${MARKER}%`));
  const after = await countAll();
  expect(after).toBe(baselineCount);
  await client.end();
});

describe("createEntryCore — authorization (defense in depth)", () => {
  it("rejects an unauthenticated request and writes nothing", async () => {
    const before = await countMarked();
    const result = await createEntryCore(validValues("anon-create"), anonDeps);
    expect(result).toEqual({ ok: false, reason: "unauthorized" });
    expect(await countMarked()).toBe(before);
  });

  it("rejects a signed-in non-curator (user_metadata is not trusted)", async () => {
    const before = await countMarked();
    const result = await createEntryCore(
      validValues("nonc-create"),
      nonCuratorDeps,
    );
    expect(result).toEqual({ ok: false, reason: "unauthorized" });
    expect(await countMarked()).toBe(before);
  });
});

describe("createEntryCore — validation", () => {
  it("returns structured field errors and writes nothing for an invalid payload", async () => {
    const before = await countMarked();
    const bad: EntryFormValues = {
      ...emptyEntryFormValues(),
      programName: `${MARKER}invalid`,
    };
    const result = await createEntryCore(bad, curatorDeps);
    expect(result.ok).toBe(false);
    if (!result.ok && result.reason === "validation") {
      expect(result.errors.organizationName).toBeDefined();
      expect(result.errors.websiteUrl).toBeDefined();
      expect(result.errors.stageEligibility).toBeDefined();
    } else {
      throw new Error("expected a validation failure");
    }
    // No write for an invalid payload.
    expect(await countMarked()).toBe(before);
  });

  it("rejects an invalid URL without writing", async () => {
    const before = await countMarked();
    const result = await createEntryCore(
      { ...validValues("bad-url"), websiteUrl: "not-a-url" },
      curatorDeps,
    );
    expect(result.ok).toBe(false);
    if (!result.ok && result.reason === "validation") {
      expect(result.errors.websiteUrl).toBeDefined();
    } else {
      throw new Error("expected a validation failure");
    }
    expect(await countMarked()).toBe(before);
  });
});

describe("createEntryCore — success", () => {
  it("inserts a valid entry as a curator and persists tags + verification date", async () => {
    const result = await createEntryCore(validValues("create-ok"), curatorDeps);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("expected success");
    }

    const [row] = await db
      .select()
      .from(entries)
      .where(eq(entries.id, result.id));
    expect(row).toBeDefined();
    expect(row.programName).toBe(`${MARKER}create-ok`);
    expect(row.tags).toEqual(["alpha", "beta"]);
    expect(row.costClassification).toBe("Free");
    // last_verified_at persisted from the submitted date.
    expect(row.lastVerifiedAt.toISOString().slice(0, 10)).toBe("2026-03-01");
  });

  it("persists nonblank text and free-text tags without normalization", async () => {
    const values = {
      ...validValues("create-fidelity"),
      description: "  Exact description.  ",
      neighborhood: "  Mott Haven  ",
      tags: ["  youth coding  ", "Café 🎓"],
    };
    const result = await createEntryCore(values, curatorDeps);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("expected success");
    }

    const [row] = await db
      .select()
      .from(entries)
      .where(eq(entries.id, result.id));
    expect(row.description).toBe(values.description);
    expect(row.neighborhood).toBe(values.neighborhood);
    expect(row.tags).toEqual(values.tags);
  });
});

describe("updateEntryCore", () => {
  it("rejects a non-curator update and leaves the row unchanged", async () => {
    // Seed a row as the curator first.
    const created = await createEntryCore(
      validValues("update-auth"),
      curatorDeps,
    );
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error("setup failed");

    const result = await updateEntryCore(
      created.id,
      { ...validValues("update-auth"), description: "HACKED" },
      nonCuratorDeps,
    );
    expect(result).toEqual({ ok: false, reason: "unauthorized" });

    const [row] = await db
      .select()
      .from(entries)
      .where(eq(entries.id, created.id));
    expect(row.description).toBe("Integration test entry.");
  });

  it("updates an existing entry as a curator and bumps updated_at", async () => {
    const created = await createEntryCore(
      validValues("update-ok"),
      curatorDeps,
    );
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error("setup failed");

    const [before] = await db
      .select()
      .from(entries)
      .where(eq(entries.id, created.id));

    const result = await updateEntryCore(
      created.id,
      {
        ...validValues("update-ok"),
        description: "Updated description.",
        tags: ["gamma"],
        lastVerifiedAt: "2026-04-15",
      },
      curatorDeps,
    );
    expect(result).toEqual({ ok: true, id: created.id });

    const [after] = await db
      .select()
      .from(entries)
      .where(eq(entries.id, created.id));
    expect(after.description).toBe("Updated description.");
    expect(after.tags).toEqual(["gamma"]);
    expect(after.lastVerifiedAt.toISOString().slice(0, 10)).toBe("2026-04-15");
    expect(after.updatedAt.getTime()).toBeGreaterThanOrEqual(
      before.updatedAt.getTime(),
    );
  });

  it("returns not_found for a valid payload against an unknown id (no write)", async () => {
    const before = await countMarked();
    const unknownId = "00000000-0000-4000-8000-000000000001";
    const result = await updateEntryCore(
      unknownId,
      validValues("update-missing"),
      curatorDeps,
    );
    expect(result).toEqual({ ok: false, reason: "not_found" });
    // No new marked rows created by a not_found update.
    expect(await countMarked()).toBe(before);
  });

  it("rejects an invalid update payload with structured errors (no write)", async () => {
    const created = await createEntryCore(
      validValues("update-invalid"),
      curatorDeps,
    );
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error("setup failed");

    const result = await updateEntryCore(
      created.id,
      { ...validValues("update-invalid"), sourceUrl: "nope" },
      curatorDeps,
    );
    expect(result.ok).toBe(false);
    if (!result.ok && result.reason === "validation") {
      expect(result.errors.sourceUrl).toBeDefined();
    } else {
      throw new Error("expected a validation failure");
    }

    const [row] = await db
      .select()
      .from(entries)
      .where(eq(entries.id, created.id));
    // Untouched by the rejected update.
    expect(row.sourceUrl).toBe("https://example.org/source");
  });
});
