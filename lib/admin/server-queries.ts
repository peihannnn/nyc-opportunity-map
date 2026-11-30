import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { entries, type Entry } from "@/lib/db/schema";

export interface HealthOverview {
  total: number;
  healthy: number;
  needsReview: number;
  neverChecked: number;
  entries: Array<{
    id: string;
    programName: string;
    sourceOrgName: string;
    status: string | null;
    code: number | null;
    lastOkAt: Date | null;
  }>;
}

/**
 * Server-only admin query helpers.
 *
 * Unlike the PUBLIC query layer (`lib/entries/server-queries.ts`), which always
 * excludes `hidden`/`retired` rows, the curator needs to load ANY entry by id —
 * including hidden and retired ones — in order to edit it. This module is the
 * curator-scoped counterpart: it is `server-only` and binds the protected
 * application client, so it can only run on the server (inside the already
 * middleware-protected `/admin` route group) and never reaches a client bundle.
 *
 * It performs a pure read and the same UUID guard the public layer uses is not
 * needed here because the admin route params come from entries the curator
 * navigated to; a malformed id simply returns `null`.
 */

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Fetch any entry by id for the curator edit form, regardless of
 * `hidden`/`retired` state. Returns `null` for a malformed id or when no row
 * exists, so the edit page can render a 404.
 */
export async function getEntryForEdit(id: string): Promise<Entry | null> {
  if (!UUID_PATTERN.test(id)) {
    return null;
  }

  const rows = await db
    .select()
    .from(entries)
    .where(eq(entries.id, id))
    .limit(1);

  return rows[0] ?? null;
}

/** A compact operations view for the curator dashboard. */
export async function getHealthOverview(): Promise<HealthOverview> {
  const rows = await db
    .select({
      id: entries.id,
      programName: entries.programName,
      sourceOrgName: entries.sourceOrgName,
      status: entries.healthCheckStatus,
      code: entries.healthCheckCode,
      lastOkAt: entries.healthLastOkAt,
      retired: entries.retired,
    })
    .from(entries);

  const active = rows.filter((entry) => !entry.retired);
  const needsReview = active.filter(
    (entry) => entry.status !== null && entry.status !== "ok",
  );

  return {
    total: active.length,
    healthy: active.filter((entry) => entry.status === "ok").length,
    needsReview: needsReview.length,
    neverChecked: active.filter((entry) => entry.status === null).length,
    entries: needsReview
      .sort((a, b) => statusPriority(a.status) - statusPriority(b.status))
      .slice(0, 8),
  };
}

function statusPriority(status: string | null): number {
  if (status === "confirmed_broken") return 0;
  if (status?.startsWith("indeterminate")) return 1;
  return 2;
}
