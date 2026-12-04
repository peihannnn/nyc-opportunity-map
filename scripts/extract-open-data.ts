import { desc, eq, sql } from "drizzle-orm";

import { createDbClient } from "../lib/db/client";
import { opportunityCandidates } from "../lib/db/schema";
import {
  collectInputs,
  extractCandidate,
  hashExtractionInput,
  type SourceKind,
} from "../lib/intelligence/extract";
import {
  DEFAULT_EXTRACTION_MODEL,
  createAnthropicModel,
} from "../lib/intelligence/extract-anthropic";

/**
 * Adds LLM-extracted facts to candidates created by `npm run ingest:open-data`.
 *
 * Dry run by default (no API calls, no writes). Pass --run to call the model.
 *   tsx scripts/extract-open-data.ts [--run] [--limit=N] [--source=jobs-nyc|sbs-courses]
 *
 * Results are stored under normalized_data.extracted and reused while the
 * input text, prompt version, and model are unchanged. They do not change the
 * candidate fingerprint or the diff.
 */

const args = process.argv.slice(2);
const run = args.includes("--run");
const limit = Number(
  args.find((a) => a.startsWith("--limit="))?.split("=")[1] ?? 5,
);
const onlySource = args.find((a) => a.startsWith("--source="))?.split("=")[1];

async function main() {
  if (!Number.isInteger(limit) || limit < 1)
    throw new Error("--limit must be a positive integer.");
  const { db, client } = createDbClient();
  try {
    const modelId = process.env.EXTRACTION_MODEL || DEFAULT_EXTRACTION_MODEL;
    const rows = await db
      .select({
        id: opportunityCandidates.id,
        data: opportunityCandidates.normalizedData,
      })
      .from(opportunityCandidates)
      .where(
        sql`${opportunityCandidates.classification} in ('new','updated','no_change')
          and ${opportunityCandidates.normalizedData}->>'schemaVersion' = '2'`,
      )
      .orderBy(desc(opportunityCandidates.createdAt));

    // Newest row per source key only.
    const seen = new Set<string>();
    const todo: {
      id: string;
      kind: SourceKind;
      key: string;
      fields: Record<string, unknown>;
    }[] = [];
    let upToDate = 0;
    let noText = 0;
    let inputChars = 0;
    for (const { id, data } of rows) {
      const kind = data.sourceKind as SourceKind;
      const key = `${kind}:${String(data.sourceKey)}`;
      if (seen.has(key) || (onlySource && kind !== onlySource)) continue;
      seen.add(key);
      const fields = (data.fields ?? {}) as Record<string, unknown>;
      const inputs = collectInputs(kind, fields);
      if (Object.keys(inputs).length === 0) {
        noText++;
        continue;
      }
      const hash = hashExtractionInput(kind, inputs, modelId);
      const stored = data.extracted as { inputHash?: string } | undefined;
      if (stored?.inputHash === hash) {
        upToDate++;
        continue;
      }
      inputChars += Object.values(inputs).join("").length;
      todo.push({ id, kind, key, fields });
    }

    console.log(
      `candidates needing extraction=${todo.length} up-to-date=${upToDate} no free text=${noText}`,
    );
    console.log(
      `rough input size ~${Math.round(inputChars / 4).toLocaleString()} tokens (chars/4) across all ${todo.length}`,
    );
    if (!run) {
      console.log(
        `Dry run. Model would be ${modelId}. Re-run with --run [--limit=N] to call it (default limit ${limit}).`,
      );
      return;
    }

    const { model } = createAnthropicModel(modelId);
    let cost = 0;
    let unknownCost = false;
    for (const item of todo.slice(0, limit)) {
      try {
        const result = await extractCandidate({
          sourceKind: item.kind,
          candidateFields: item.fields,
          model,
          modelId,
        });
        const current = await db
          .select({ data: opportunityCandidates.normalizedData })
          .from(opportunityCandidates)
          .where(eq(opportunityCandidates.id, item.id))
          .limit(1);
        await db
          .update(opportunityCandidates)
          .set({
            normalizedData: {
              ...(current[0]?.data ?? {}),
              extracted: { ...result, extractedAt: new Date().toISOString() },
            },
          })
          .where(eq(opportunityCandidates.id, item.id));
        const usage = result.usage;
        if (usage?.costUsd == null) unknownCost = true;
        else cost += usage.costUsd;
        const kept = Object.values(result.fields).filter(
          (f) => f !== "Not confirmed",
        ).length;
        console.log(
          `${item.key.slice(0, 40)} kept=${kept}/${Object.keys(result.fields).length} ` +
            `tokens=${usage?.inputTokens ?? 0}+${usage?.outputTokens ?? 0} ` +
            `cost=$${(usage?.costUsd ?? 0).toFixed(4)} latency=${result.latencyMs}ms` +
            (result.issues.length ? ` downgraded=${result.issues.length}` : ""),
        );
      } catch (error) {
        console.error(
          `${item.key.slice(0, 40)} failed: ${error instanceof Error ? error.message : "unknown error"}`,
        );
      }
    }
    console.log(
      `Estimated spend this run: $${cost.toFixed(4)}${unknownCost ? " (some prices unknown)" : ""}`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Extraction failed.");
  process.exitCode = 1;
});
