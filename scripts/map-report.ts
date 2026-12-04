import { desc, sql } from "drizzle-orm";

import { createDbClient } from "../lib/db/client";
import { opportunityCandidates, sourceSnapshots } from "../lib/db/schema";
import { mapSourceCandidate } from "../lib/intelligence/map-to-entry";
import { eq } from "drizzle-orm";

/**
 * Read-only report: how many ingested candidates could be published to the
 * public directory, and why the rest cannot. Changes nothing.
 *
 *   npm run map:report
 */
async function main() {
  const { db, client } = createDbClient();
  try {
    const rows = await db
      .select({
        data: opportunityCandidates.normalizedData,
        classification: opportunityCandidates.classification,
        review: opportunityCandidates.reviewStatus,
        capturedAt: sourceSnapshots.capturedAt,
      })
      .from(opportunityCandidates)
      .innerJoin(
        sourceSnapshots,
        eq(opportunityCandidates.snapshotId, sourceSnapshots.id),
      )
      .where(
        sql`${opportunityCandidates.classification} in ('new','updated')
          and ${opportunityCandidates.normalizedData}->>'schemaVersion' = '2'`,
      )
      .orderBy(desc(opportunityCandidates.createdAt));

    const seen = new Set<string>();
    let publishable = 0;
    let curatorBorough = 0;
    let total = 0;
    const reasons = new Map<string, number>();
    for (const { data, capturedAt } of rows) {
      const key = `${String(data.sourceKind)}:${String(data.sourceKey)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      total++;
      const mapped = mapSourceCandidate(data, { verifiedAt: capturedAt });
      if (mapped.ok) publishable++;
      else if (mapped.needsBorough) curatorBorough++;
      if (!mapped.ok)
        for (const reason of mapped.reasons) {
          const label = reason.replace(/\(.*\)/, "(…)");
          reasons.set(label, (reasons.get(label) ?? 0) + 1);
        }
    }
    console.log(
      `distinct candidates=${total} publishable=${publishable} publishable once a curator picks the borough=${curatorBorough}`,
    );
    for (const [reason, count] of [...reasons].sort((a, b) => b[1] - a[1]))
      console.log(`  ${String(count).padStart(4)}  ${reason}`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Report failed.");
  process.exitCode = 1;
});
