import pLimit from "p-limit";

import type { SourceCheckResult } from "./check-source";

export interface HealthSource {
  id: string;
  sourceUrl: string;
}

export interface SweepSummary {
  checked: number;
  ok: number;
  confirmedBroken: number;
  indeterminate: number;
  errors: number;
}

interface SweepDependencies<T extends HealthSource> {
  check: (entry: T) => Promise<SourceCheckResult>;
  persist: (entry: T, result: SourceCheckResult) => Promise<void>;
  concurrency?: number;
}

/** Run an isolated batch: one source failure never aborts the rest. */
export async function runHealthSweep<T extends HealthSource>(
  entries: T[],
  dependencies: SweepDependencies<T>,
): Promise<SweepSummary> {
  const limit = pLimit(dependencies.concurrency ?? 5);
  const settled = await Promise.allSettled(
    entries.map((entry) =>
      limit(async () => {
        const result = await dependencies.check(entry);
        await dependencies.persist(entry, result);
        return result;
      }),
    ),
  );

  const summary: SweepSummary = {
    checked: settled.length,
    ok: 0,
    confirmedBroken: 0,
    indeterminate: 0,
    errors: 0,
  };

  for (const result of settled) {
    if (result.status === "rejected") summary.errors += 1;
    else if (result.value.status === "ok") summary.ok += 1;
    else if (result.value.status === "confirmed_broken")
      summary.confirmedBroken += 1;
    else summary.indeterminate += 1;
  }

  return summary;
}
