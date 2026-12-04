import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { createDbClient } from "../lib/db/client";
import {
  seedEntries,
  SeedRefusedError,
  SeedValidationError,
} from "../lib/seed/seed-entries";

/**
 * Seed script — CLI wrapper around `seedEntries`.
 *
 * ## Safety model (destructive replacement is OPT-IN)
 *
 * By default this script NEVER deletes. It validates every record first, then:
 *   - if `entries` already has rows, it REFUSES (writes nothing) and exits
 *     non-zero with a clear message;
 *   - if `entries` is empty, it inserts the dataset.
 *
 * Passing `--replace` enables destructive replacement: in a single
 * transaction the existing rows are deleted and the new dataset inserted
 * (atomic). If any record is invalid, validation fails first and nothing is
 * deleted or inserted.
 *
 * In every case validation runs completely BEFORE any write, and the whole
 * dataset is written all-or-nothing (one invalid record blocks the seed).
 *
 * Input file selection (in priority order):
 *   1. `--file=<path>` CLI argument
 *   2. `SEED_FILE` environment variable
 *   3. default `data/seed.json`
 *
 * No secret (e.g. DATABASE_URL) is ever printed. Paths and counts only.
 */

interface CliArgs {
  filePath: string;
  replace: boolean;
}

/** Resolve the input file path and flags from CLI args / env var / defaults. */
function parseArgs(argv: string[]): CliArgs {
  const fileArg = argv.find((a) => a.startsWith("--file="));
  const fromArg = fileArg ? fileArg.slice("--file=".length) : undefined;
  const chosen = fromArg ?? process.env.SEED_FILE ?? "data/seed.json";
  const replace = argv.includes("--replace");
  return { filePath: resolve(process.cwd(), chosen), replace };
}

async function main(): Promise<void> {
  const { filePath, replace } = parseArgs(process.argv.slice(2));

  // --- Read + parse the input file (no DB connection needed to fail here) ---
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8"));
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.error(`Seed failed: could not read or parse ${filePath}`);
    console.error(`  ${reason}`);
    process.exit(1);
  }

  if (!Array.isArray(parsed)) {
    console.error(
      `Seed failed: ${filePath} must contain a JSON array of records.`,
    );
    process.exit(1);
  }

  const records = parsed as unknown[];
  console.log(`Seeding from: ${filePath}`);
  console.log(
    `Mode:         ${replace ? "replace (destructive)" : "insert (safe, no delete)"}`,
  );
  console.log(`Records found: ${records.length}`);

  const { db, client } = createDbClient();

  try {
    const result = await seedEntries(records, { db, replace });
    console.log("");
    console.log("Seed summary");
    console.log(`  file used:          ${filePath}`);
    console.log(`  mode:               ${result.mode}`);
    console.log(`  records validated:  ${result.validated}`);
    console.log(`  records deleted:    ${result.deleted}`);
    console.log(`  records inserted:   ${result.inserted}`);
    console.log(`  exit status:        0 (success)`);
  } catch (err) {
    if (err instanceof SeedRefusedError) {
      // Safe-mode refusal: the table already had rows and --replace was not
      // given. Nothing was deleted or inserted.
      console.error("");
      console.error(err.message);
      console.error("");
      console.error("Seed summary");
      console.error(`  file used:          ${filePath}`);
      console.error(
        `  mode:               refused (safe mode, table not empty)`,
      );
      console.error(`  records deleted:    0`);
      console.error(`  records inserted:   0`);
      console.error(`  exit status:        1 (refused)`);
      process.exitCode = 1;
      return;
    }

    if (err instanceof SeedValidationError) {
      console.error("");
      console.error(
        `Validation failed for ${err.invalid.length} record(s). Nothing was written to the database.`,
      );
      for (const { index, errors } of err.invalid) {
        console.error(`  record[${index}]:`);
        for (const message of errors) {
          console.error(`    - ${message}`);
        }
      }
      console.error("");
      console.error("Seed summary");
      console.error(`  file used:          ${filePath}`);
      console.error(
        `  records validated:  ${records.length - err.invalid.length} of ${records.length}`,
      );
      console.error(`  records deleted:    0`);
      console.error(`  records inserted:   0`);
      console.error(`  exit status:        1 (validation error)`);
      process.exitCode = 1;
      return;
    }

    // Database / transaction error — the transaction rolled back, so no rows
    // were written. Surface the message (never the connection string).
    const reason = err instanceof Error ? err.message : String(err);
    console.error("");
    console.error(
      "Seed failed during the database transaction (rolled back — no rows written).",
    );
    console.error(`  ${reason}`);
    console.error("");
    console.error("Seed summary");
    console.error(`  file used:          ${filePath}`);
    console.error(`  records inserted:   0`);
    console.error(`  exit status:        1 (database error)`);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

void main();
