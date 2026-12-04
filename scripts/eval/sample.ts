import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { desc, sql } from "drizzle-orm";

import { createDbClient } from "../../lib/db/client";
import { opportunityCandidates } from "../../lib/db/schema";
import { emptyLabels, type EvalCase } from "../../lib/intelligence/eval";
import { collectInputs, type SourceKind } from "../../lib/intelligence/extract";

/**
 * Picks the eval cases from the latest ingested candidates and writes one
 * evals/cases/<caseId>.json each, with every label set to "unlabeled".
 *
 * The pick is deterministic (ordered by a hash of the source key), so a re-run
 * selects the same postings. Existing case files are never overwritten, so
 * labels you have already written are safe.
 *
 *   tsx scripts/eval/sample.ts
 *
 * Plan: 15 jobs-nyc (5 "hard": no confirmed deadline or empty minimum
 * qualifications) and 10 sbs-courses (3 "hard": empty prerequisites).
 */

const PLAN: Record<
  SourceKind,
  {
    total: number;
    hard: number;
    isHard: (f: Record<string, unknown>) => boolean;
  }
> = {
  "jobs-nyc": {
    total: 15,
    hard: 5,
    isHard: (f) =>
      f.post_until === "Not confirmed" || !f.minimum_qual_requirements,
  },
  "sbs-courses": { total: 10, hard: 3, isHard: (f) => !f.prerequisites },
};

const casesDir = resolve(process.cwd(), "evals/cases");

function caseIdFor(kind: SourceKind, key: string): string {
  const safe = /^[A-Za-z0-9_-]{1,40}$/.test(key)
    ? key
    : createHash("sha256").update(key).digest("hex").slice(0, 12);
  return `${kind}-${safe}`;
}

async function main() {
  const { db, client } = createDbClient();
  try {
    const rows = await db
      .select({ data: opportunityCandidates.normalizedData })
      .from(opportunityCandidates)
      .where(
        sql`${opportunityCandidates.classification} in ('new','updated','no_change')
          and ${opportunityCandidates.normalizedData}->>'schemaVersion' = '2'`,
      )
      .orderBy(desc(opportunityCandidates.createdAt));

    const pool: Record<
      SourceKind,
      { key: string; fields: Record<string, unknown> }[]
    > = { "jobs-nyc": [], "sbs-courses": [] };
    const seen = new Set<string>();
    for (const { data } of rows) {
      const kind = data.sourceKind as SourceKind;
      const key = String(data.sourceKey);
      const id = `${kind}:${key}`;
      if (!(kind in pool) || seen.has(id)) continue;
      seen.add(id);
      const fields = (data.fields ?? {}) as Record<string, unknown>;
      // A case with no free text cannot test extraction.
      if (Object.keys(collectInputs(kind, fields)).length === 0) continue;
      pool[kind].push({ key, fields });
    }

    mkdirSync(casesDir, { recursive: true });
    let written = 0;
    for (const kind of Object.keys(PLAN) as SourceKind[]) {
      const plan = PLAN[kind];
      const ordered = [...pool[kind]].sort((a, b) =>
        hash(kind, a.key).localeCompare(hash(kind, b.key)),
      );
      const hard = ordered.filter((c) => plan.isHard(c.fields));
      const easy = ordered.filter((c) => !plan.isHard(c.fields));
      const picks = [
        ...hard.slice(0, plan.hard),
        ...easy.slice(0, plan.total - Math.min(plan.hard, hard.length)),
      ].slice(0, plan.total);
      if (picks.length < plan.total)
        console.warn(
          `${kind}: only ${picks.length} of ${plan.total} cases available (hard available: ${hard.length}).`,
        );
      for (const pick of picks) {
        const caseId = caseIdFor(kind, pick.key);
        const file = resolve(casesDir, `${caseId}.json`);
        if (existsSync(file)) continue;
        const evalCase: EvalCase = {
          caseId,
          sourceKind: kind,
          sourceKey: pick.key,
          inputs: collectInputs(kind, pick.fields),
          labels: emptyLabels(kind),
        };
        writeFileSync(file, `${JSON.stringify(evalCase, null, 2)}\n`);
        written++;
      }
      console.log(`${kind}: selected ${picks.length}`);
    }
    console.log(
      `Wrote ${written} new case file(s) to evals/cases. Existing files were left untouched.`,
    );
  } finally {
    await client.end();
  }
}

function hash(kind: string, key: string): string {
  return createHash("sha256").update(`${kind}:${key}`).digest("hex");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Sampling failed.");
  process.exitCode = 1;
});
