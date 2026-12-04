import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { validateSeedRecord } from "./validate";
import {
  BOROUGHS,
  CATEGORIES,
  STAGES,
  type Borough,
  type Category,
  type Stage,
} from "./types";

/**
 * Regression guard for the development seed dataset (Task 6.2).
 *
 * This reads the on-disk `data/seed.dev.json`, asserts it is an array of
 * exactly 10 records, runs the real `validateSeedRecord` on each, and prints a
 * per-record line plus a summary. It also independently confirms borough,
 * category, and stage coverage (NOT via the validator).
 *
 * No database or network access occurs here.
 */

const here = dirname(fileURLToPath(import.meta.url));
const seedPath = resolve(here, "../../data/seed.dev.json");

function loadSeed(): unknown {
  return JSON.parse(readFileSync(seedPath, "utf8"));
}

describe("data/seed.dev.json", () => {
  it("is an array of exactly 10 records", () => {
    const data = loadSeed();
    expect(Array.isArray(data)).toBe(true);
    expect((data as unknown[]).length).toBe(10);
  });

  it("validates every record with zero errors", () => {
    const data = loadSeed() as unknown[];
    let validCount = 0;
    let invalidCount = 0;

    data.forEach((record, index) => {
      const result = validateSeedRecord(record);
      const name =
        record && typeof record === "object" && "program_name" in record
          ? String((record as Record<string, unknown>).program_name)
          : "(no program_name)";

      if (result.valid) {
        validCount += 1;
        console.log(`[${index}] ${name}: VALID`);
      } else {
        invalidCount += 1;
        console.log(
          `[${index}] ${name}: INVALID -> ${result.errors.join("; ")}`,
        );
      }
    });

    console.log(
      `Summary: total=${data.length} valid=${validCount} invalid=${invalidCount}`,
    );

    expect(invalidCount).toBe(0);
    expect(validCount).toBe(data.length);
  });

  it("covers the required boroughs, categories, and stages", () => {
    const data = loadSeed() as Array<Record<string, unknown>>;

    const boroughs = new Set(data.map((r) => r.borough as Borough));
    const categories = new Set(data.map((r) => r.category as Category));
    const stages = new Set(
      data.flatMap((r) => (r.stage_eligibility as Stage[]) ?? []),
    );

    // Every physical borough is represented directly OR covered by Citywide.
    const physicalBoroughs: Borough[] = [
      "Manhattan",
      "Brooklyn",
      "Queens",
      "Bronx",
      "Staten Island",
    ];
    const hasCitywide = boroughs.has("Citywide");
    for (const b of physicalBoroughs) {
      expect(boroughs.has(b) || hasCitywide).toBe(true);
    }

    // All five categories appear.
    for (const c of CATEGORIES) {
      expect(categories.has(c)).toBe(true);
    }

    // All three stages appear.
    for (const s of STAGES) {
      expect(stages.has(s)).toBe(true);
    }

    console.log(
      `Coverage: boroughs={${[...boroughs].join(", ")}} ` +
        `categories=${categories.size}/${CATEGORIES.length} ` +
        `stages=${stages.size}/${STAGES.length}`,
    );

    // Sanity: every borough value is a known borough.
    for (const b of boroughs) {
      expect(BOROUGHS.includes(b)).toBe(true);
    }
  });
});
