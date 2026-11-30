import { describe, expect, it } from "vitest";

import type { SourceCheckResult } from "./check-source";
import { runHealthSweep } from "./run-sweep";

const healthyResult: SourceCheckResult = {
  status: "ok",
  hidden: false,
  code: 200,
  checkedAt: new Date("2026-01-01T00:00:00Z"),
  lastOkAt: new Date("2026-01-01T00:00:00Z"),
};

describe("runHealthSweep", () => {
  it("never exceeds the configured concurrency", async () => {
    let active = 0;
    let peak = 0;
    const records = Array.from({ length: 14 }, (_, index) => ({
      id: String(index),
      sourceUrl: `https://example.org/${index}`,
    }));

    const summary = await runHealthSweep(records, {
      concurrency: 5,
      check: async () => {
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 2));
        active -= 1;
        return healthyResult;
      },
      persist: async () => undefined,
    });

    expect(peak).toBe(5);
    expect(summary).toMatchObject({ checked: 14, ok: 14, errors: 0 });
  });

  it("reports a failed source without aborting the batch", async () => {
    const persisted: string[] = [];
    const records = ["a", "bad", "c"].map((id) => ({
      id,
      sourceUrl: `https://example.org/${id}`,
    }));

    const summary = await runHealthSweep(records, {
      check: async (entry) => {
        if (entry.id === "bad") throw new Error("network failed");
        return healthyResult;
      },
      persist: async (entry) => {
        persisted.push(entry.id);
      },
    });

    expect(summary).toMatchObject({ checked: 3, ok: 2, errors: 1 });
    expect(persisted.sort()).toEqual(["a", "c"]);
  });
});
