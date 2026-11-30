import { and, arrayContains, eq, max, ne, sql, type SQL } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

import { entries, type Entry } from "../db/schema";
import type { Borough, Category, Cost, Stage } from "../seed/types";

// Re-export the constrained literal types so consumers can import the public
// filter contract and its value types from this single module.
export type { Borough, Category, Cost, Stage };

/**
 * Minimal Drizzle database type accepted by `getEntriesWithDb`.
 *
 * `getEntriesWithDb` only ever issues a `select().from().where()` read, so it
 * accepts any `PostgresJsDatabase` regardless of the schema generic it was
 * constructed with. This keeps the function compatible with BOTH:
 *   - the protected application client from `lib/db/index.ts`
 *     (`drizzle(client)` — no schema generic), and
 *   - the guard-free test/script client from `lib/db/client.ts`
 *     (`drizzle<typeof schema>` — schema generic).
 *
 * The type is imported with `import type` so this module introduces NO runtime
 * dependency on any database client module.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type EntriesDb = PostgresJsDatabase<any>;

/**
 * Public filter contract for the directory query layer.
 *
 * Every field is optional. An absent field means "do not filter on this
 * dimension". This mirrors the public URL query parameters accepted by the
 * directory page (`borough`, `category`, `stage`, `cost`, `q`) and is the
 * single source of truth for what the directory can filter by.
 */
export interface EntryFilters {
  borough?: Borough;
  category?: Category;
  stage?: Stage;
  cost?: Cost;
  /** Free-text search term matched against program name, description, tags. */
  q?: string;
}

/**
 * Normalize a search term: trim surrounding whitespace. An empty or
 * whitespace-only term is treated as "no search filter" (returns `null`).
 */
function normalizeSearchTerm(q: string | undefined): string | null {
  if (typeof q !== "string") {
    return null;
  }
  const trimmed = q.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Pure, in-memory predicate that decides whether a single `Entry` satisfies a
 * set of filters. This is the authoritative definition of the directory's
 * filter/search semantics; `getEntriesWithDb` builds a SQL query whose WHERE
 * clauses mirror this logic exactly. Property tests exercise this helper
 * heavily, and an integration cross-check asserts the SQL query returns the
 * same set so the two implementations cannot silently diverge.
 *
 * Semantics (all ANDed):
 *   - Hidden, retired, or closed entries NEVER match the default directory.
 *   - `borough`   : exact match on `entry.borough`.
 *   - `category`  : exact match on `entry.category`.
 *   - `cost`      : exact match on `entry.costClassification`.
 *   - `stage`     : the selected Stage must be one of `entry.stageEligibility`.
 *   - `q`         : case-insensitive substring of the TRIMMED term in
 *                   `programName`, `description`, OR any element of `tags`.
 *                   Empty/whitespace-only `q` is ignored.
 */
export function entryMatches(entry: Entry, filters: EntryFilters): boolean {
  // Non-negotiable exclusion, applied regardless of any filter.
  if (entry.hidden || entry.retired || entry.applicationStatus === "Closed") {
    return false;
  }

  if (filters.borough !== undefined && entry.borough !== filters.borough) {
    return false;
  }

  if (filters.category !== undefined && entry.category !== filters.category) {
    return false;
  }

  if (filters.cost !== undefined && entry.costClassification !== filters.cost) {
    return false;
  }

  if (filters.stage !== undefined) {
    const stages = entry.stageEligibility ?? [];
    if (!stages.includes(filters.stage)) {
      return false;
    }
  }

  const term = normalizeSearchTerm(filters.q);
  if (term !== null) {
    const needle = term.toLowerCase();
    const inName = (entry.programName ?? "").toLowerCase().includes(needle);
    const inDescription = (entry.description ?? "")
      .toLowerCase()
      .includes(needle);
    const inTags = (entry.tags ?? []).some((t) =>
      (t ?? "").toLowerCase().includes(needle),
    );
    if (!inName && !inDescription && !inTags) {
      return false;
    }
  }

  return true;
}

/**
 * Escape the LIKE/ILIKE metacharacters (`%`, `_`) and the escape character
 * itself in a user-supplied search term, so the term is matched literally
 * inside a `%term%` pattern rather than interpreted as a wildcard.
 */
function escapeLikePattern(term: string): string {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/**
 * Canonical RFC 4122 UUID shape (8-4-4-4-12 hex), case-insensitive. Used to
 * reject a malformed `id` before it reaches the `uuid` column, where Postgres
 * would otherwise throw a cast error.
 */
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Fetch public directory entries matching `filters` using the provided `db`.
 *
 * The `db` handle is a REQUIRED, explicitly-injected parameter — this module
 * never imports a database client itself. The protected application client
 * (`lib/db/index.ts`) is injected via the server-only wrapper in
 * `lib/entries/server-queries.ts`; tests and scripts inject the guard-free
 * client from `lib/db/client.ts`. This keeps `queries.ts` free of any runtime
 * dependency on a db module and usable from any runtime (Next.js server,
 * `tsx`, Vitest).
 *
 * Builds ONE Drizzle SELECT against `entries` with every WHERE clause ANDed:
 *   - ALWAYS requires `hidden = false`, `retired = false`, and an application
 *     status other than `Closed` (non-negotiable, applied regardless of
 *     filters). Server-side Drizzle access bypasses RLS, so this exclusion MUST
 *     live in application code.
 *   - `borough` / `category` / `cost`: equality on the matching column.
 *   - `stage`: Postgres array containment — `stage_eligibility @> ARRAY[:stage]`
 *     (the selected Stage must be an element of the entry's array).
 *   - `q` (non-empty after trim): case-insensitive match where the term appears
 *     in `program_name`, `description`, OR any element of `tags`. Tags are
 *     searched via `EXISTS (SELECT 1 FROM unnest(tags) t WHERE t ILIKE :pattern)`.
 *     An empty/whitespace-only `q` adds no search clause.
 *
 * Pure read: performs NO writes.
 */
export async function getEntriesWithDb(
  db: EntriesDb,
  filters: EntryFilters,
): Promise<Entry[]> {
  const conditions: SQL[] = [
    // Non-negotiable for default discovery: omit hidden, retired, and closed.
    eq(entries.hidden, false),
    eq(entries.retired, false),
    ne(entries.applicationStatus, "Closed"),
  ];

  if (filters.borough !== undefined) {
    conditions.push(eq(entries.borough, filters.borough));
  }

  if (filters.category !== undefined) {
    conditions.push(eq(entries.category, filters.category));
  }

  if (filters.cost !== undefined) {
    conditions.push(eq(entries.costClassification, filters.cost));
  }

  if (filters.stage !== undefined) {
    // Postgres array containment: stage_eligibility @> ARRAY[:stage].
    conditions.push(arrayContains(entries.stageEligibility, [filters.stage]));
  }

  const term = normalizeSearchTerm(filters.q);
  if (term !== null) {
    const pattern = `%${escapeLikePattern(term)}%`;
    // Case-insensitive match across program_name, description, OR any tag.
    // Tags are a text[] column, searched element-wise via unnest + ILIKE.
    conditions.push(
      sql`(
        ${entries.programName} ILIKE ${pattern} ESCAPE '\\'
        OR ${entries.description} ILIKE ${pattern} ESCAPE '\\'
        OR EXISTS (
          SELECT 1 FROM unnest(${entries.tags}) AS t
          WHERE t ILIKE ${pattern} ESCAPE '\\'
        )
      )`,
    );
  }

  const rows = await db
    .select()
    .from(entries)
    .where(and(...conditions));

  return rows;
}

/**
 * Return the most recent `last_verified_at` across all PUBLIC entries, or
 * `null` when there are no public entries.
 *
 * This powers the "data last updated" timestamp on the directory (Requirement
 * 9.5). It mirrors the directory's visibility rule exactly — only
 * `hidden = false AND retired = false` rows are considered — so the displayed
 * `hidden = false AND retired = false AND application_status != Closed` rows
 * are considered, so the displayed freshness date mirrors the default
 * directory rather than reflecting a hidden, retired, or closed entry. Like
 * `getEntriesWithDb`, it takes the `db` handle as an injected parameter and
 * performs a pure read.
 */
export async function getLastUpdatedWithDb(
  db: EntriesDb,
): Promise<Date | null> {
  const [row] = await db
    .select({ lastUpdated: max(entries.lastVerifiedAt) })
    .from(entries)
    .where(
      and(
        eq(entries.hidden, false),
        eq(entries.retired, false),
        ne(entries.applicationStatus, "Closed"),
      ),
    );

  return row?.lastUpdated ?? null;
}

/**
 * Fetch a single PUBLIC entry by its `id`, or `null` if no public entry has
 * that id.
 *
 * "Public" applies the same non-negotiable visibility rule as the directory:
 * an entry that is `hidden = true` OR `retired = true` is treated as if it does
 * not exist and yields `null`, so the detail page can return a 404 without
 * revealing that a hidden/retired entry exists at that id. Server-side Drizzle
 * access bypasses RLS, so this exclusion MUST live here in application code.
 *
 * Like the other query helpers, it takes the `db` handle as an injected
 * parameter and performs a pure read.
 */
export async function getEntryByIdWithDb(
  db: EntriesDb,
  id: string,
): Promise<Entry | null> {
  // The `id` column is a Postgres `uuid`; passing a non-UUID string makes
  // Postgres raise a cast error (a 500 at the route). A malformed id can never
  // match a real row, so short-circuit to `null` (→ 404) before querying.
  if (!UUID_PATTERN.test(id)) {
    return null;
  }

  const rows = await db
    .select()
    .from(entries)
    .where(
      and(
        eq(entries.id, id),
        eq(entries.hidden, false),
        eq(entries.retired, false),
      ),
    )
    .limit(1);

  return rows[0] ?? null;
}
