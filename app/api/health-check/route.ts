import { timingSafeEqual } from "node:crypto";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { entries } from "@/lib/db/schema";
import { checkSource } from "@/lib/health-check/check-source";
import { runHealthSweep } from "@/lib/health-check/run-sweep";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Weekly, secret-protected source sweep with bounded parallelism. */
export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get("authorization"))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select({
      id: entries.id,
      sourceUrl: entries.sourceUrl,
      hidden: entries.hidden,
      healthCheckStatus: entries.healthCheckStatus,
    })
    .from(entries)
    .where(eq(entries.retired, false));

  const summary = await runHealthSweep(rows, {
    check: (entry) => checkSource(entry.sourceUrl),
    persist: async (entry, result) => {
      await db
        .update(entries)
        .set({
          healthCheckStatus: result.status,
          healthCheckCode: result.code,
          healthLastOkAt: result.lastOkAt ?? undefined,
          // Recover entries hidden by this checker, but preserve a curator's
          // unrelated manual hide decision.
          hidden:
            result.hidden ||
            (entry.hidden && entry.healthCheckStatus !== "confirmed_broken"),
        })
        .where(eq(entries.id, entry.id));
    },
  });

  return Response.json(summary);
}

function isAuthorized(authorization: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !authorization?.startsWith("Bearer ")) return false;

  const supplied = authorization.slice("Bearer ".length);
  const expectedBuffer = Buffer.from(secret);
  const suppliedBuffer = Buffer.from(supplied);
  return (
    expectedBuffer.length === suppliedBuffer.length &&
    timingSafeEqual(expectedBuffer, suppliedBuffer)
  );
}
