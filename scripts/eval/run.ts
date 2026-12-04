import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  checkCase,
  failureLog,
  scoreCase,
  summarize,
  type CaseRun,
} from "../../lib/intelligence/eval";
import { extractCandidate } from "../../lib/intelligence/extract";
import {
  DEFAULT_EXTRACTION_MODEL,
  createAnthropicModel,
} from "../../lib/intelligence/extract-anthropic";
import { loadEnvLocal } from "../../lib/db/client";

/**
 * Runs extraction over the HAND-LABELED cases only and scores it.
 *
 * Dry run by default: reports how many cases are ready and why others are not.
 * Pass --run to call the model (this costs real money).
 *
 *   tsx scripts/eval/run.ts [--run]
 *
 * Writes evals/results/<timestamp>.json (summary + per-case outcomes) and
 * evals/results/<timestamp>.failures.json (one categorized entry per miss).
 */

const run = process.argv.includes("--run");
const casesDir = resolve(process.cwd(), "evals/cases");
const resultsDir = resolve(process.cwd(), "evals/results");

const pct = (v: number | null) =>
  v === null ? "n/a" : `${(v * 100).toFixed(1)}%`;

async function main() {
  loadEnvLocal();
  const files = readdirSync(casesDir).filter((f) => f.endsWith(".json"));
  const ready = [];
  const notReady: string[] = [];
  const coverage: Record<string, number> = {};
  for (const file of files) {
    const check = checkCase(
      JSON.parse(readFileSync(resolve(casesDir, file), "utf8")),
    );
    if (check.ready) {
      ready.push(check.evalCase);
      for (const field of check.labeledFields) {
        const key = `${check.evalCase.sourceKind}.${field}`;
        coverage[key] = (coverage[key] ?? 0) + 1;
      }
    } else notReady.push(`  ${file}: ${check.reason}`);
  }
  console.log(`cases=${files.length} scorable=${ready.length}`);
  if (notReady.length)
    console.log(`Not scored:\n${notReady.slice(0, 40).join("\n")}`);
  console.log("Labeled cases per field (unlabeled fields are not scored):");
  for (const [key, n] of Object.entries(coverage).sort())
    console.log(`  ${key.padEnd(44)} ${n}`);
  const modelId = process.env.EXTRACTION_MODEL || DEFAULT_EXTRACTION_MODEL;
  if (!run) {
    console.log(
      `Dry run. Model would be ${modelId}. Re-run with --run to score ${ready.length} case(s).`,
    );
    return;
  }
  if (ready.length === 0) throw new Error("No labeled cases to score.");

  const { model } = createAnthropicModel(modelId);
  const runs: CaseRun[] = [];
  for (const evalCase of ready) {
    const result = await extractCandidate({
      sourceKind: evalCase.sourceKind,
      candidateFields: evalCase.inputs,
      model,
      modelId,
    });
    runs.push({ evalCase, result, outcomes: scoreCase(evalCase, result) });
    console.log(`${evalCase.caseId} done (${result.latencyMs}ms)`);
  }

  const summary = summarize(runs);
  const failures = failureLog(runs);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  mkdirSync(resultsDir, { recursive: true });
  writeFileSync(
    resolve(resultsDir, `${stamp}.json`),
    `${JSON.stringify(
      {
        ranAt: new Date().toISOString(),
        model: modelId,
        promptVersion: runs[0]?.result.promptVersion,
        summary,
        cases: runs.map((r) => ({
          caseId: r.evalCase.caseId,
          outcomes: r.outcomes.map((o) => ({
            field: o.field,
            outcome: o.outcome,
          })),
          usage: r.result.usage,
          latencyMs: r.result.latencyMs,
        })),
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(
    resolve(resultsDir, `${stamp}.failures.json`),
    `${JSON.stringify(failures, null, 2)}\n`,
  );

  console.log(`\nModel ${modelId}, ${summary.cases} cases`);
  console.log(`Accuracy on stated fields:  ${pct(summary.statedAccuracy)}`);
  console.log(`Abstention accuracy:        ${pct(summary.abstentionAccuracy)}`);
  console.log(`Evidence validity (raw):    ${pct(summary.evidenceValidity)}`);
  console.log(`Schema failures:            ${summary.schemaFailures}`);
  console.log(
    `Mean cost / case:           ${summary.meanCostUsd === null ? "n/a" : `$${summary.meanCostUsd.toFixed(4)}`}`,
  );
  console.log(
    `Mean latency / case:        ${summary.meanLatencyMs === null ? "n/a" : `${Math.round(summary.meanLatencyMs)}ms`}`,
  );
  console.log("\nPer field (n = labeled cases):");
  for (const [key, t] of Object.entries(summary.perField).sort()) {
    const n = t.stated + t.absent;
    console.log(
      `  ${key.padEnd(44)} n=${String(n).padStart(2)}  correct ${t.correct + t.abstained}/${n}`,
    );
  }
  console.log(
    `Failures logged:            ${failures.length} -> evals/results/${stamp}.failures.json`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Eval run failed.");
  process.exitCode = 1;
});
