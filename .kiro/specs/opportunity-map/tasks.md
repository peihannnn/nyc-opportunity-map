# Implementation Plan: Opportunity Map

> **Rebaselined 2026-11-30:** This is retained as implementation history, not the
> current priority order. New work follows
> `../opportunity-intelligence-data-foundation/tasks.md` and
> `../opportunity-pulse-visual-experience/tasks.md`.

### Authoritative status correction

The legacy checkboxes do not fully reflect repository evidence. Use this table
when interpreting the tasks below.

| Classification | Legacy work |
| --- | --- |
| Completed | 1–7, 9–15, curator authentication/middleware in 16, create/edit in 17, source-health route/classification/concurrency/cron in 19–20 |
| Partial | 16 because production curator provisioning is manual; 18 because health metrics exist but retire/reverify workflow does not; 21–26 because unit/property coverage and README exist but CI, automated accessibility/performance, comprehensive integration, deployment, and release evidence do not |
| Missing | 8 launch inventory; 14.3 composite-field response property; 17.2 final round-trip property; close/retire/reverify operations; local-to-production release runbook |
| Obsolete or reframed | Task 8's broad 30–50 multi-category dataset is superseded by the PRD's 40 actionable paid-work/free-training launch gate; map/comparison work is maintained but is not a core V1 launch dependency; URL health is not content verification |

The first new implementation task is the shared CI quality gate, followed by the
one-source intelligence vertical slice. No legacy unchecked box should be
treated as higher priority without reference to the new specs.

## Overview

Convert the Opportunity Map design into discrete, independently testable coding tasks organized across seven milestones: project foundation, seed data pipeline, public directory, public exploration, curator workflow, reliability, and quality/release. Each task builds on its predecessors and ends with the system in a working, integrated state. No task produces hanging code outside the application graph.

The language for all implementation is **TypeScript** with the Next.js 15 App Router, Drizzle ORM, Supabase Postgres, Tailwind CSS, Vitest, and fast-check, as specified in the design document.

---

## Tasks

### Milestone 1: Project Foundation

- [x] 1. Initialize Next.js 15 project with TypeScript and Tailwind CSS
  - Scaffold a new Next.js 15 project using the App Router and TypeScript template
  - Configure `tsconfig.json` with strict mode enabled
  - Install and configure Tailwind CSS with a `tailwind.config.ts` targeting `app/**` and `components/**`
  - Add `prettier` and `eslint` with the Next.js recommended config
  - Verify the dev server starts and renders the default page
  - **Files / components likely affected:** `package.json`, `tsconfig.json`, `tailwind.config.ts`, `eslint.config.mjs`, `app/layout.tsx`, `app/page.tsx`
  - **Dependencies:** none
  - **Acceptance criteria:** `next dev` runs without errors; Tailwind utility classes apply correctly on the default page; TypeScript compilation passes with `tsc --noEmit`
  - **Tests required:** none at this stage
  - _Requirements: 8.1, 8.4_

- [x] 2. Configure environment variables and Supabase local dev stack
  - Create a `.env.local.example` file listing every required environment variable with placeholder values and inline comments: `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`
  - Add `.env.local` to `.gitignore`
  - Run `supabase init` to create the `supabase/` directory and `config.jsonc` (Supabase CLI 3.x generates JSONC, not TOML)
  - Document the `supabase start` command and expected local service URLs in a `docs/local-dev.md` file
  - **Files / components likely affected:** `.env.local.example`, `.gitignore`, `supabase/config.jsonc`, `docs/local-dev.md`
  - **Dependencies:** Task 1
  - **Acceptance criteria:** `.env.local.example` contains all six variables; `supabase start` succeeds locally and exposes a Postgres connection and Studio UI; `.env.local` is not tracked by git
  - **Tests required:** none
  - **Manual actions:** Team member must run `supabase start` locally and confirm connection; a real Supabase project must be created in the Supabase dashboard for staging/production use (project URL and anon/service-role keys recorded)
  - _Requirements: 6.1_

- [x] 3. Install Drizzle ORM with postgres-js driver and configure the database client
  - Install `drizzle-orm`, `postgres` (postgres-js), and `drizzle-kit` as dependencies
  - Create `lib/db/index.ts` that initializes a Drizzle client using `DATABASE_URL` from environment variables
  - Add a `drizzle.config.ts` pointing at `lib/db/schema.ts` and the `supabase/migrations/` output directory
  - Verify the client module resolves without import errors
  - **Files / components likely affected:** `lib/db/index.ts`, `drizzle.config.ts`, `package.json`
  - **Dependencies:** Task 2
  - **Acceptance criteria:** `import { db } from '@/lib/db'` resolves in TypeScript without errors; `drizzle-kit generate` runs without crashing (schema file may be empty placeholder at this point)
  - **Tests required:** none
  - _Requirements: 10.4_

- [x] 4. Define the Entry and ContextIndicator schema with Drizzle and generate the initial migration
  - Write `lib/db/schema.ts` containing `pgTable` definitions for `entries` and `context_indicators` with all column types matching the design: `uuid` primary keys with `gen_random_uuid()`, `text NOT NULL`, `boolean NOT NULL DEFAULT false`, `double precision NULLABLE`, `timestamptz NOT NULL`, `timestamptz NULLABLE`
  - Include the `tags text[]` NULLABLE column on the `entries` table (Postgres text array) for optional free-text discovery tags
  - Export TypeScript types `Entry` and `NewEntry` using Drizzle's `InferSelectModel` / `InferInsertModel`; the inferred types must represent `tags` as `string[] | null`
  - Run `drizzle-kit generate` to produce the initial SQL migration file in `supabase/migrations/`
  - **Files / components likely affected:** `lib/db/schema.ts`, `supabase/migrations/0000_initial_schema.sql`
  - **Dependencies:** Task 3
  - **Acceptance criteria:** Schema file exports all columns listed in the design for both tables, including the `tags text[]` NULLABLE column on `entries`; `drizzle-kit generate` produces a valid SQL file; `tsc --noEmit` passes; `Entry` and `NewEntry` types accurately reflect nullable and non-nullable columns, with `tags` typed as `string[] | null`
  - **Tests required:** none (schema correctness validated in migration apply step)
  - _Requirements: 10.4_

- [x] 5. Apply RLS policies in the migration and run against the local Supabase instance
  - Create a separate `0001_rls.sql` migration (do NOT edit the `0000` table-creation migration); enable RLS on `entries` and `context_indicators`; add the Entry policies:
    - anon SELECT where `hidden = false AND retired = false` (scoped TO the `anon` role only)
    - Curator SELECT of all rows (including hidden/retired) plus INSERT/UPDATE, restricted to authenticated users whose TRUSTED `app_metadata.role` claim equals `'curator'` (checked via `auth.jwt() -> 'app_metadata' ->> 'role'`) — NOT any `authenticated` user, NOT a Postgres-setting/UID allowlist; `user_metadata` must NEVER be used for authorization because it is user-editable. There is NO DELETE policy (retire via `retired = true`)
    - Authenticated users WITHOUT the curator claim match no entries SELECT policy and therefore receive ZERO rows, and cannot INSERT or UPDATE
  - Add a ContextIndicator anon SELECT (all rows) policy; add no anon or authenticated write policy (rows are populated only via seed/migration using the secret key)
  - Define NO service_role RLS policy — the health-check route uses the server-only `SUPABASE_SECRET_KEY` (service_role), which BYPASSES RLS, so such a policy would be dead code. The restriction that health checks update only `health_check_status`, `health_check_code`, `health_last_ok_at`, and `hidden` is enforced in application code and tests, not via RLS
  - Public sign-ups and anonymous sign-in must be disabled in the Supabase configuration (`config.jsonc`) so the `authenticated` role cannot be acquired by anyone other than the provisioned Curator (provisioning and the `app_metadata.role` claim are handled in Task 16.2)
  - Run `drizzle-kit migrate` against the local Supabase Postgres connection string to apply both migrations
  - Verify in Supabase Studio that RLS is enabled and all policies appear
  - **Files / components likely affected:** `supabase/migrations/0001_rls.sql`, `supabase/config.jsonc`, `lib/db/index.ts` (secret-key client helper)
  - **Dependencies:** Task 4
  - **Acceptance criteria:** Supabase Studio shows RLS enabled on both tables and all policies present; a query via the anon key returns zero rows for `hidden = true` entries; a query via the secret (service_role) key returns all rows (it bypasses RLS); the Entry write/full-SELECT policy matches only authenticated users whose `app_metadata.role = 'curator'` claim is present (not a blanket `authenticated` grant, not a UID allowlist), so an authenticated account without the curator claim receives ZERO entries and cannot INSERT or UPDATE
  - **Tests required:** manual verification in Supabase Studio; integration test stub can be added in Milestone 7
  - **Manual actions:** Curator must run `drizzle-kit migrate` against the production Supabase project once credentials are available; the Curator account's `app_metadata.role = 'curator'` claim must be set once Task 16.2 has provisioned the account
  - _Requirements: 6.1_

---

### Milestone 2: Seed Data Pipeline

- [x] 6. Define the SeedRecord TypeScript type and JSON validation logic
  - Create `lib/seed/types.ts` with the `SeedRecord` interface matching the design (all required and optional fields, with strict types for `Category`, `Stage[]`, `Cost`, and `Borough` using union types); `stage_eligibility` must be explicitly typed as a string array (`Stage[]`); include the optional `tags?: string[]` field
  - Write `lib/seed/validate.ts` with a `validateSeedRecord(record: unknown): { valid: true; data: SeedRecord } | { valid: false; errors: string[] }` function that checks all required fields are present, the `website_url` and `source_url` pass the WHATWG `URL` constructor (**syntactic validity only — no reachability check is performed**), and `last_verified_at` is a valid ISO 8601 date
  - Validate `stage_eligibility`: it must be a non-empty array of valid Stage values; reject records where it is missing, not an array, empty, or contains an invalid Stage value
  - Treat `tags` as optional: an absent field or an empty array is valid; if present, it must be an array of strings, otherwise the record is rejected with a field-level error
  - Write `lib/seed/validate.test.ts` with unit tests: a fully valid record, records missing each required field one at a time, records with invalid URLs, a record with a valid URL that includes a path, a record with `tags` absent, a record with `tags: []`, a record with valid string tags, and a record with a non-string element in `tags` (rejected)
  - **Note on verification:** Live/reachable status is established by manual browser-based verification by the Curator when recording `last_verified_at`. Automated validation checks URL syntax only. Automated Health Checks run separately and may legitimately return 403/429 for valid live sources.
  - **Files / components likely affected:** `lib/seed/types.ts`, `lib/seed/validate.ts`, `lib/seed/validate.test.ts`
  - **Dependencies:** Task 4
  - **Acceptance criteria:** Validator rejects any record missing a required field with a named error; validator rejects syntactically invalid URLs (WHATWG `URL` constructor) and performs no reachability check; validator treats `tags` as optional and rejects a present-but-non-string-array `tags` value; validator accepts fully valid records; all unit tests pass
  - **Tests required:** unit tests (Vitest); see also Property 5 test in Task 6.1
  - _Requirements: 6.6, 6.7, 10.5, 10.6_

- [x]* 6.1 Write property test for seed/form validation consistency (Property 5)
  - **Property 5: Seed and form validation reject invalid records consistently**
  - Use fast-check to generate random record objects with arbitrary combinations of missing required fields and invalid URLs; assert every such record is rejected with a field-level error; assert valid records are accepted; assert no DB write path is reachable from an invalid record
  - Annotate test: `Feature: opportunity-map, Property 5: seed-and-form-validation-consistency`
  - Minimum 100 iterations
  - **Validates: Requirements 6.6, 6.7, 10.5**

- [x] 6.2 Compile the development seed dataset — 10 manually verified entries for UI development
  - Create `data/seed.dev.json` containing **exactly 10** manually verified entries spanning multiple boroughs and multiple categories (not necessarily all five of each), sufficient to build and exercise the public UI (Directory, Entry detail, Map View, Comparison View)
  - Each entry must include a syntactically valid `website_url` and `source_url` and a `last_verified_at` date; include at least one entry with populated `tags` and at least one entry with `latitude`/`longitude` null (to exercise the accessible list alternative for Entries without verified coordinates)
  - This dataset is for development only; it does NOT gate public launch (the full 30–50 entry dataset in Task 8 is the release gate)
  - **Files / components likely affected:** `data/seed.dev.json`
  - **Dependencies:** Task 6 (validation type definitions)
  - **Acceptance criteria:** `data/seed.dev.json` contains exactly 10 records; every record passes `validateSeedRecord` with zero errors; entries span at least two boroughs and at least two categories; at least one record has non-empty `tags`; at least one record has null coordinates
  - **Tests required:** run the seed script in dev mode against the local Supabase instance to confirm all 10 records load
  - **Manual actions:** Requires light manual verification of each program's URL and basic details — enough to make the UI realistic, not the exhaustive verification required for the release-gate dataset in Task 8
  - _Requirements: 10.3, 10.5_

- [x] 7. Write the seed script connecting to Supabase Postgres
  - Create `scripts/seed.ts` that selects its input file from either `data/seed.dev.json` or `data/seed.json` — chosen via a CLI argument (`--file=<path>`) or a `SEED_FILE` env var, defaulting to `data/seed.json`
  - Implement **validate-all-then-insert-all-or-nothing**: first parse and run EVERY record through `validateSeedRecord` before opening any transaction or writing anything. If ANY record is invalid, write NOTHING to the database, log every invalid record together with its field-level errors, and exit with a non-zero code. (No record is ever skipped — one invalid record blocks the whole seed.) This validate-all-first guarantee applies to BOTH the default and `--replace` modes below, so an invalid dataset never deletes or inserts anything.
  - **Default mode is non-destructive:** before inserting, check whether the `entries` table already contains any rows. If it is non-empty, the script REFUSES — it writes nothing (no delete, no insert), prints a clear message instructing the operator to pass `--replace` for a destructive reset, and exits with a non-zero code. Only when the table is empty does it open a single Drizzle transaction and insert all records using the `DATABASE_URL` connection.
  - **Destructive replacement requires an explicit `--replace` flag:** when `--replace` is passed, the script performs the delete and insert inside a SINGLE Drizzle transaction — it deletes all existing `entries` rows and then inserts the new dataset atomically, so any failure rolls back both the delete and the insert, leaving the table unchanged. Because validation runs completely first, an invalid record under `--replace` deletes nothing.
  - Add npm scripts to `package.json`: `"db:seed": "tsx scripts/seed.ts"` (safe default mode, targets `data/seed.json`, refuses to overwrite a non-empty table) and `"db:seed:dev": "tsx scripts/seed.ts --file=data/seed.dev.json --replace"` (local dev reset that replaces existing rows)
  - **Files / components likely affected:** `scripts/seed.ts`, `package.json`
  - **Dependencies:** Task 5, Task 6
  - **Acceptance criteria:** Validation runs completely before any transaction is opened, and an invalid dataset performs ZERO writes (no delete, no insert) and exits non-zero in BOTH default and `--replace` modes, logging every invalid record with its field-level errors; in DEFAULT mode the script never deletes and, when the `entries` table is non-empty, refuses with a clear message and zero writes (non-zero exit), while inserting all records in one transaction only when the table is empty; in `--replace` mode the script performs an atomic single-transaction delete-then-insert that rolls back both on any failure; the script can load either `data/seed.dev.json` or `data/seed.json` via the `--file` argument or `SEED_FILE` env var
  - **Tests required:** integration test verifying (a) full insert on an all-valid dataset into an empty table, (b) default-mode refusal with zero writes and non-zero exit against a non-empty table, (c) `--replace` performing an atomic delete-then-insert, and (d) zero writes plus non-zero exit when any single record is invalid in either mode, against the local Supabase instance (can be added in Milestone 7)
  - _Requirements: 10.3, 10.5_

- [ ] 8. Compile the full release-gate seed dataset — 30–50 manually verified NYC opportunity entries
  - **This is a RELEASE GATE before public launch, not a development dependency.** Public UI tasks depend on the 10-entry dev seed (Task 6.2); public launch depends on this full 30–50 entry dataset.
  - Create `data/seed.json` containing between 30 and 50 verified entries covering all five boroughs (Manhattan, Brooklyn, Queens, Bronx, Staten Island) and all five categories (Learning Programs, Career-Readiness Programs, Mentorship and Networking, Community Organizations, Scholarships and Financial Aid)
  - Each entry must include a `website_url` and `source_url` that pass syntactic validation (WHATWG `URL` constructor) AND have been manually verified live by the Curator, plus a `last_verified_at` date within the last 180 days recorded at the time of that manual verification
  - Across the dataset, all three Stage values must appear in entries' `stage_eligibility` arrays (an entry may list one or more stages), and the dataset must include at least some entries classified as `Free`
  - **Note on verification:** Live/reachable status is established by manual browser-based verification by the Curator when recording `last_verified_at`. Automated validation checks URL syntax only. Automated Health Checks run separately and may legitimately return 403/429 for valid live sources.
  - **Files / components likely affected:** `data/seed.json`
  - **Dependencies:** Task 6 (validation type definitions), Task 7 (seed script)
  - **Acceptance criteria:** The seed script completes with **0 invalid records** — any single invalid record blocks the entire seed; all five boroughs and all five categories have at least one entry; `last_verified_at` is within 180 days of seed date; all URLs pass syntactic validation AND have been manually verified live by the Curator
  - **Tests required:** run the full seed script against the local Supabase instance as final validation
  - **Manual actions:** This task requires team/Curator research, manual browser-based verification of each program's live URL and eligibility details, and manual recording of `last_verified_at` for each entry. Auto-generation is not acceptable — entries must reflect real, active NYC programs.
  - _Requirements: 10.1, 10.2, 10.3, 10.7_

---

### Milestone 3: Public Directory

- [x] 9. Build the shared Entry query layer (filter + search)
  - Container task: the query-layer implementation and its property tests live in the subtasks below.

  - [x] 9.1 Implement the Entry query layer (filter + search)
    - Create `lib/entries/queries.ts` with a `getEntries(filters: EntryFilters): Promise<Entry[]>` function that constructs a Drizzle query against the `entries` table, applying WHERE clauses for `borough`, `category`, `stage_eligibility` (a `text[]` column filtered via Postgres array containment — the selected Stage must be one of the entry's `stage_eligibility` array elements), `cost_classification`, and a case-insensitive match for `q` across `program_name`, `description`, and the `tags text[]` array (via Postgres array containment / `unnest` + ILIKE); always excludes `hidden = true` and `retired = true` rows
    - Export the `EntryFilters` type
    - Write unit tests in `lib/entries/queries.test.ts` with a Drizzle mock or test database: each filter type in isolation, all filters combined, a query that matches only via a `tags` value, empty result set, and no-filter (returns all public entries)
    - **Files / components likely affected:** `lib/entries/queries.ts`, `lib/entries/queries.test.ts`
    - **Dependencies:** Task 5
    - **Acceptance criteria:** Each filter correctly restricts results; combined filters are ANDed; the `q` search matches entries whose `program_name`, `description`, OR `tags` contain the query term (case-insensitive); `hidden` and `retired` entries are always excluded; TypeScript types are consistent with the schema
    - **Tests required:** unit tests; see also Property 1, 2, 7, 11 tests (Tasks 9.2–9.5)
    - _Requirements: 1.2, 1.3, 1.4, 4.5, 6.4_

- [x]* 9.2 Write property test for filter conjunction (Property 1)
  - **Property 1: Filter conjunction returns only matching entries**
  - Use fast-check to generate random Entry datasets and random filter combinations; assert every returned entry satisfies every active filter and no satisfying entry is absent from results
  - Annotate: `Feature: opportunity-map, Property 1: filter-conjunction`
  - Minimum 100 iterations
  - **Dependencies:** Task 9.1
  - **Validates: Requirements 1.3, 1.4**

- [x]* 9.3 Write property test for search result subsetting (Property 2)
  - **Property 2: Search results are subsets matching query terms**
  - Use fast-check to generate random Entry datasets (including entries with populated `tags` arrays) and query strings; assert every returned entry has the query term in `program_name`, `description`, or one of its `tags` (case-insensitive); assert no matching entry — including one that matches only via a tag — is absent
  - Annotate: `Feature: opportunity-map, Property 2: search-subset`
  - Minimum 100 iterations
  - **Dependencies:** Task 9.1
  - **Validates: Requirements 1.2**

- [x]* 9.4 Write property test for hidden/retired exclusion (Property 7)
  - **Property 7: Hidden and retired entries are excluded from all public results**
  - Use fast-check to generate random Entry datasets with mixed `hidden`/`retired` flags and random filter combinations; assert no entry with `hidden = true` or `retired = true` appears in any result from `getEntries`
  - Annotate: `Feature: opportunity-map, Property 7: hidden-retired-exclusion`
  - Minimum 100 iterations
  - **Dependencies:** Task 9.1
  - **Validates: Requirements 4.5, 6.4**

- [x]* 9.5 Write property test for stateless filtering (Property 11)
  - **Property 11: Directory filtering produces no server-side data writes**
  - Use fast-check to generate random filter parameter sets; call `getEntries` with each set and assert zero DB writes occur (spy on the Drizzle client's mutation methods)
  - Annotate: `Feature: opportunity-map, Property 11: stateless-filtering`
  - Minimum 100 iterations
  - **Dependencies:** Task 9.1
  - **Validates: Requirements 5.3**

- [x] 10. Build the Directory index page with filter UI and search
  - Create `app/directory/page.tsx` as a Next.js Server Component that reads `searchParams` for `q`, `borough`, `category`, `stage`, and `cost`; calls `getEntries` with those filters; and renders a list of Entry cards
  - Create `components/directory/FilterBar.tsx` as a Client Component that renders dropdown/select controls for Borough, Category, Stage, and Cost; on change it uses `useRouter` to push updated URL params without a full page reload
  - Create `components/directory/SearchInput.tsx` as a Client Component for the text search field
  - Create `components/directory/EntryCard.tsx` rendering `program_name`, `organization_name`, category badge, borough, and cost; optionally display the entry's `tags` as small chips when present
  - Render a "data last updated" timestamp by querying `MAX(last_verified_at)` from the entries table (Requirement 9.5)
  - Render an empty-state component when no entries match (Requirement 1.6)
  - **Files / components likely affected:** `app/directory/page.tsx`, `components/directory/FilterBar.tsx`, `components/directory/SearchInput.tsx`, `components/directory/EntryCard.tsx`, `components/directory/EmptyState.tsx`
  - **Dependencies:** Task 9.1
  - **Acceptance criteria:** Changing a filter updates the URL and re-renders results without a full reload; hidden/retired entries never appear; empty state renders with broadening suggestion when no entries match; "data last updated" timestamp is present; page renders correctly on 320px viewport (Requirement 8.1, 8.5)
  - **Tests required:** unit tests for EmptyState component; end-to-end behavior covered by integration tests in Milestone 7
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 5.1, 5.3, 8.1, 8.5, 9.5_

- [x] 11. Build the Entry detail page with Source Record and stale-data warning
  - Container task: the Entry detail implementation and its property tests live in the subtasks below.

  - [x] 11.1 Implement the Entry detail page and stale-data warning
    - Create `app/directory/[id]/page.tsx` as a Server Component that fetches a single Entry by ID using Drizzle (returns 404 if `hidden = true`, `retired = true`, or not found)
    - Render all required fields per Requirement 1.5: program name, organization name, description, eligibility notes, cost, location/service area, website URL, source organization name, source URL, and verification date
    - Render a stale-data warning banner if `now - last_verified_at >= 180 days` (Requirement 4.4)
    - Configure ISR with `revalidate = 86400` (24-hour revalidation) for curator-added entries
    - Write unit tests for the stale-data threshold logic: 179 days → no warning; 180 days → warning; 181 days → warning (the rule is `now - last_verified_at >= 180 days`)
    - **Files / components likely affected:** `app/directory/[id]/page.tsx`, `components/directory/StaleWarning.tsx`, `lib/entries/stale.ts`
    - **Dependencies:** Task 9.1
    - **Acceptance criteria:** All 10 required fields render; the stale warning appears when `now - last_verified_at >= 180 days` (shown at exactly 180 days, not shown at 179 days); hidden/retired entries return 404; eligibility notes are displayed verbatim without paraphrasing; ISR revalidation is set to 24 hours
    - **Tests required:** unit tests for stale threshold; see also Property 4 and Property 8 tests (Tasks 11.2–11.3)
    - _Requirements: 1.5, 1.7, 4.1, 4.4, 9.1_

- [x]* 11.2 Write property test for stale and queue thresholds (Property 4)
  - **Property 4: Stale and queue thresholds are applied consistently**
  - Use fast-check to generate random `last_verified_at` timestamps and current timestamps; assert the stale-data warning fires if and only if the gap is `>= 180 days`; assert the admin queue flag fires if and only if the gap is `>= 150 days`; both computed from the same `last_verified_at` field
  - Annotate: `Feature: opportunity-map, Property 4: stale-queue-thresholds`
  - Minimum 100 iterations
  - **Dependencies:** Task 11.1
  - **Validates: Requirements 4.4, 6.5, 9.1, 9.2**

- [x]* 11.3 Write property test for Entry detail completeness (Property 8)
  - **Property 8: Entry detail completeness — all required fields present**
  - Use fast-check to generate random valid Entry objects; render the Entry detail component; assert all 10 required fields are present in the output and that no field has been transformed or omitted
  - Annotate: `Feature: opportunity-map, Property 8: entry-detail-completeness`
  - Minimum 100 iterations
  - **Dependencies:** Task 11.1
  - **Validates: Requirements 1.5, 1.7, 4.1**

- [x] 12. Build the Data Sources and Limitations static page
  - Create `app/data-sources/page.tsx` as a fully static Server Component
  - List all primary data sources used in the seed dataset (URL, organization, date)
  - Describe the entry selection and verification methodology
  - Document known coverage gaps (e.g., Staten Island, outer-borough neighborhoods)
  - State the 180-day freshness policy in plain language
  - **Files / components likely affected:** `app/data-sources/page.tsx`
  - **Dependencies:** Task 10 (directory structure established)
  - **Acceptance criteria:** Page renders statically (no dynamic data fetch); all four sections present (sources list, methodology, gaps, freshness policy); 180-day policy stated explicitly; page is reachable from the main navigation
  - **Tests required:** none beyond accessibility checks in Milestone 7
  - _Requirements: 4.3, 9.3_

---

### Milestone 4: Public Exploration

- [x] 13. Build the Map View page with react-leaflet and OpenStreetMap
  - Add `react-leaflet` and `leaflet` dependencies; add `@types/leaflet` for TypeScript
  - Create `app/map/page.tsx` that uses `next/dynamic` with `ssr: false` to load a `MapClient` component (required to avoid Leaflet SSR hydration errors)
  - Create `components/map/MapClient.tsx` as a Client Component rendering a `MapContainer` with OpenStreetMap tiles
  - Add a GeoJSON layer for NYC borough polygons from a local `public/borough-boundaries.geojson` file (choropleth-style shading for Resource Density — count only, never a composite score)
  - Add an Entry marker layer using entry lat/lng data fetched from a `GET /api/entries` endpoint; cluster markers at zoom levels < 12
  - Add the mandatory Resource Density disclaimer as an always-visible element (never behind a toggle): "Fewer mapped resources does not indicate fewer actual opportunities" (Requirement 2.3)
  - Add `aria-label` to each marker; add `aria-describedby` on the borough layer pointing to the disclaimer
  - **Files / components likely affected:** `app/map/page.tsx`, `components/map/MapClient.tsx`, `public/borough-boundaries.geojson`, `app/api/entries/route.ts`
  - **Dependencies:** Task 9.1
  - **Acceptance criteria:** Map renders with borough polygons and entry markers; disclaimer is always visible; `ssr: false` is set on the dynamic import; each marker has an `aria-label`; API endpoint returns only non-hidden, non-retired entries
  - **Tests required:** unit tests for the API route; Property 7 and Property 10 tests cover hidden-entry exclusion and no-composite-fields
  - _Requirements: 2.1, 2.3, 2.5, 7.2, 7.3_

- [x] 14. Add Map View interactive features: borough selection, marker popups, and accessible list alternative
  - [x] 14.1 Implement borough selection, marker popups, and accessible controls/table
    - Wire borough selection (polygon click AND a keyboard-operable borough control) to highlight the selected borough and filter the markers, accessible list, and counts to that borough; store the selection in the URL `borough` filter so it stays in sync with the Directory and Comparison views; provide a reset control (Requirement 2.2)
    - Implement marker click/keyboard activation to display a summary card popup with Entry name, category, and a link to the Entry detail page (Requirement 2.4)
    - Entries with `latitude = null` or `longitude = null` (or otherwise unverified coordinates) remain in the accessible, non-map list alternative with their borough/service-area shown as text; the App does NOT place them at a borough centroid or any approximated point, and borough selection never creates an approximate location point (Requirement 2.1, 2.6)
    - Highlight the selected borough with a neutral selection affordance (heavier/dashed outline), NOT a count-based density gradient, ranking, or composite score
    - Create a keyboard-accessible `<table>`/controls below the map listing Entry counts by borough as an alternative to the visual map, with each borough name operable as a selection control (WCAG 1.1.1, 1.3.1, Requirement 7.6)
    - **Files / components likely affected:** `components/map/MapClient.tsx`, `components/map/MapView.tsx`, `lib/map/geo.ts`
    - **Dependencies:** Task 13
    - **Acceptance criteria:** Selecting a borough (by polygon click or keyboard control) highlights it, reflects the selection in the URL `borough` filter, and filters markers/list/counts to that borough; a reset control clears the selection; clicking or keyboard-activating a marker shows the summary card with a working detail link; entries without verified coordinates appear ONLY in the accessible list alternative (never at a centroid/approximated point); the accessible table renders counts for all five boroughs; counts match the database and exclude hidden/retired entries (Property 9)
    - **Tests required:** unit tests for the borough selection/filter logic and the coordinate-safety split; see Property 9 test (Task 14.2)
    - _Requirements: 2.1, 2.2, 2.4, 2.6, 7.3, 7.6_

- [x]* 14.2 Write property test for count accuracy in Map View (Property 9)
  - **Property 9: Count accuracy across Map and Comparison Views**
  - Use fast-check to generate random Entry datasets with varied `hidden`/`retired`/borough/category combinations; assert the Map View borough count equals the exact count of non-hidden, non-retired entries for each borough in the dataset
  - Annotate: `Feature: opportunity-map, Property 9: count-accuracy-map`
  - Minimum 100 iterations
  - **Validates: Requirements 2.2, 3.1**

- [ ]* 14.3 Write property test for no composite fields in public API responses (Property 10)
  - **Property 10: No composite fields in public API responses**
  - Use fast-check to generate random Entry datasets; call the `/api/entries` and comparison data endpoints; assert no computed composite or multi-indicator numeric field appears in any response
  - Annotate: `Feature: opportunity-map, Property 10: no-composite-fields`
  - Minimum 100 iterations
  - **Validates: Requirements 2.5, 3.5**

- [x] 15. Build the Comparison View page
  - [x] 15.1 Implement the Comparison View table, chart, and Context Indicator panel
    - Create `app/comparison/page.tsx` as a Server Component
    - Query the `entries` table for counts grouped by `borough × category` (non-hidden, non-retired only); render as a table (Requirement 3.1)
    - Add a Recharts `BarChart` visualizing the same Borough × Category counts; ensure bars are labeled with text values and color is not the sole encoding (Requirement 7.6)
    - Query `context_indicators`: group by `indicator_id`; for each `indicator_id`, include it only if all five boroughs have a row; render the value, `source_org`, `source_url`, and `published_at` for each displayed indicator (Requirements 3.2–3.4)
    - Render a plain-language explanation of what the view shows and what it cannot prove (Requirement 3.6)
    - **Files / components likely affected:** `app/comparison/page.tsx`, `components/comparison/ComparisonTable.tsx`, `components/comparison/ComparisonChart.tsx`, `components/comparison/ContextIndicatorPanel.tsx`, `lib/context-indicators/queries.ts`
    - **Dependencies:** Task 9.1, Task 5
    - **Acceptance criteria:** Table shows all five boroughs × five categories; Context Indicator appears only when all five boroughs have data; source attribution (org, URL, date) is present for each displayed indicator; plain-language explanation is present; no composite score or index appears; Recharts chart does not use color as the sole encoding
    - **Tests required:** unit tests for the complete-borough coverage guard; see Property 6 and Property 9 tests (Tasks 15.2, 14.2)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 7.6_

- [x]* 15.2 Write property test for Context Indicator complete-borough coverage (Property 6)
  - **Property 6: Context Indicator display requires complete borough coverage**
  - Use fast-check to generate random sets of `ContextIndicator` rows with 1–5 borough coverage per `indicator_id`; assert only indicators with rows for all five boroughs are returned by the query; assert any indicator with fewer than five borough rows is entirely absent from the output
  - Annotate: `Feature: opportunity-map, Property 6: context-indicator-coverage`
  - Minimum 100 iterations
  - **Validates: Requirements 3.4**

---

### Milestone 5: Curator Workflow

- [ ] 16. Set up Supabase Auth login and Next.js middleware for the admin route group
  - Container task: the auth/middleware implementation and Curator provisioning live in the subtasks below.

  - [x] 16.1 Implement Supabase Auth login and admin middleware
    - Install `@supabase/ssr` and `@supabase/supabase-js`
    - Create `app/admin/login/page.tsx` with an email+password form that calls the Supabase Auth `signInWithPassword` API
    - Create `middleware.ts` at the project root that uses `@supabase/ssr` to validate the Supabase session cookie server-side; redirect unauthenticated requests to `/admin/login`
    - Return a generic "Invalid credentials" error on failed login (no detail about which field was wrong) per the design's auth error handling
    - **Files / components likely affected:** `app/admin/login/page.tsx`, `middleware.ts`, `lib/supabase/server.ts` (server-side Supabase client helper)
    - **Dependencies:** Task 2
    - **Acceptance criteria:** Unauthenticated requests to any `/admin` route redirect to `/admin/login`; a valid Curator credential grants access; failed login shows "Invalid credentials" with no field detail; session is validated server-side via `@supabase/ssr`
    - **Tests required:** integration test for redirect behavior; manual test of login flow
    - **Manual actions:** Curator account provisioning and sign-up disabling are handled in Task 16.2; HTTPS must be enforced in Vercel project settings
    - _Requirements: 6.1_

- [ ] 16.2 Provision the single Curator account and disable public sign-ups
  - Create the single Curator account in the Supabase Auth dashboard (no in-app sign-up flow exists)
  - Disable public sign-ups in the Supabase Auth configuration so the `authenticated` role cannot be acquired by anyone other than the provisioned Curator
  - Set the Curator account's TRUSTED `app_metadata.role = 'curator'` claim (server-controlled, embedded in the signed JWT) that the Entry curator RLS policy (Task 5) checks via `auth.jwt()`, so only that account can SELECT all rows and INSERT/UPDATE entries; never rely on the user-editable `user_metadata` for this claim
  - Also disable anonymous sign-in in the Supabase configuration (`config.jsonc`)
  - Document the provisioning steps and the `app_metadata.role` claim setup in `docs/deployment.md`
  - **Files / components likely affected:** Supabase Auth dashboard configuration, `supabase/config.jsonc`, `docs/deployment.md`
  - **Dependencies:** Task 5 (curator RLS policy keyed on the `app_metadata.role` claim), Task 16.1 (login flow)
  - **Acceptance criteria:** No public sign-up is possible (attempting to sign up is rejected); the Curator account carries the `app_metadata.role = 'curator'` claim; only an account with that claim can write to `entries` under the RLS policy
  - **Tests required:** manual verification that (a) sign-up is disabled and (b) a second authenticated account WITHOUT the curator claim receives ZERO entries and cannot INSERT or UPDATE, while the curator account can
  - **Manual actions:** This is a Supabase dashboard action — create the account, toggle sign-ups and anonymous sign-in off, and set the account's `app_metadata.role = 'curator'` claim in the production project
  - _Requirements: 6.1_

- [x] 17. Build the Admin Entry form (create and edit)
  - [x] 17.1 Implement the EntryForm component and Server Actions
    - Create `components/admin/EntryForm.tsx` — a single React form component used for both create and edit paths
    - Include an editable **tags input** that lets the Curator add and remove zero or more free-text tags; the submitted tags are persisted to the Entry's `tags text[]` column
    - Implement client-side validation providing immediate feedback using the same validation logic as `lib/seed/validate.ts` (all required fields populated, `website_url` is a syntactically valid WHATWG URL — syntax only, no reachability check; `tags` optional but, if present, an array of strings)
    - Create a Next.js Server Action in `app/admin/entries/actions.ts` for create and update; re-run server-side validation before any DB write; return structured JSON errors on failure
    - Render field-level error messages inline and preserve the Curator's input (including entered tags) on validation failure (Requirement 6.7)
    - Create `app/admin/entries/new/page.tsx` and `app/admin/entries/[id]/page.tsx` using `EntryForm`
    - **Files / components likely affected:** `components/admin/EntryForm.tsx`, `app/admin/entries/actions.ts`, `app/admin/entries/new/page.tsx`, `app/admin/entries/[id]/page.tsx`
    - **Dependencies:** Task 16.1, Task 6
    - **Acceptance criteria:** Submitting a form with any missing required field or invalid URL shows field-level errors without discarding input (including tags); the Curator can add and remove tags and they persist to the `tags` column; a valid submission writes to the database and records the new `last_verified_at`; both client-side and server-side validation reject the same inputs (Property 5)
    - **Tests required:** unit tests for form validation edge cases including tags; server action tests for each error condition; Property 5 property test already written in Task 6.1 applies to this form as well
    - _Requirements: 6.2, 6.3, 6.6, 6.7, 6.8_

- [ ]* 17.2 Write property test for Entry data round-trip fidelity (Property 12)
  - **Property 12: Entry data round-trip fidelity**
  - Use fast-check to generate random valid Entry field values (including a randomly populated `tags` array, sometimes empty); submit through the Server Action path; retrieve from the database using `getEntries`; assert every field value — including each `tags` element and the array order — is byte-for-byte identical with no truncation, encoding change, whitespace normalization, or other transformation
  - Annotate: `Feature: opportunity-map, Property 12: entry-round-trip-fidelity`
  - Minimum 100 iterations
  - **Validates: Requirements 1.7, 6.3**

- [ ] 18. Implement Entry retire action and admin dashboard with verification queue
  - Add a `retireEntry(id: string)` Server Action in `app/admin/entries/actions.ts` that sets `retired = true` on the entry (never deletes the row)
  - Create `app/admin/page.tsx` as the admin dashboard; display:
    - Entries where `now - last_verified_at >= 150 days` (the verification queue, Requirement 6.5)
    - Entries with any non-"ok" `health_check_status` with their status value, `health_check_code`, and `health_last_ok_at` (the Health Check review queue, Requirement 11.9)
    - Entry counts by status
  - Wire a "Retire" button on each Entry form page and in the queue to the `retireEntry` action
  - **Files / components likely affected:** `app/admin/page.tsx`, `app/admin/entries/actions.ts`, `components/admin/VerificationQueue.tsx`, `components/admin/HealthCheckQueue.tsx`
  - **Dependencies:** Task 17
  - **Acceptance criteria:** Retiring an entry sets `retired = true` and removes it from public results without deleting the row; the verification queue includes an entry if and only if `now - last_verified_at >= 150 days`; the health check queue shows all non-"ok" statuses with code and last-ok timestamp; Property 4 threshold logic applies to queue membership
  - **Tests required:** unit tests for queue threshold logic; integration test for retire action
  - _Requirements: 6.4, 6.5, 11.9_

---

### Milestone 6: Reliability

- [ ] 19. Build the health check API route with status classification logic
  - [ ] 19.1 Implement the health check route handler and status classification module
    - Create `lib/health-check/classify.ts` with a pure `classify(initialCode: number | 'timeout', retryCode: number | 'timeout'): { status: HealthCheckStatus; hidden: boolean }` function implementing the full state machine from the design
    - Create `app/api/health-check/route.ts` as a Next.js route handler: validate the `Authorization: Bearer <CRON_SECRET>` header (return 401 if wrong); fetch all published entries via the service-role key; call `classify` for each entry; write results back to Postgres using `SUPABASE_SECRET_KEY`
    - Use the `User-Agent` header: `OpportunityMap-HealthCheck/1.0 (+${process.env.NEXT_PUBLIC_APP_URL})`
    - Write unit tests for each status code / retry combination using mocked `fetch`
    - **Files / components likely affected:** `app/api/health-check/route.ts`, `lib/health-check/classify.ts`, `lib/health-check/classify.test.ts`
    - **Dependencies:** Task 5, Task 18
    - **Acceptance criteria:** Each of the seven status code scenarios produces the correct `health_check_status` string and `hidden` flag; `hidden = true` only for confirmed 404/410 after retry; no entry is ever deleted; 401 returned for missing/wrong token; service-role key used for all DB writes
    - **Tests required:** unit tests for all status classification paths; see Property 3 test (Task 19.2)
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.10_

- [ ]* 19.2 Write property test for health check status machine (Property 3)
  - **Property 3: Health check status machine produces correct status and visibility**
  - Use fast-check to generate random (initial status code, retry status code) pairs; assert the `classify` function produces the correct `health_check_status` string and `hidden` flag for every possible outcome pair; assert `hidden = true` only when both responses are 404 or 410
  - Annotate: `Feature: opportunity-map, Property 3: health-check-status-machine`
  - Minimum 100 iterations
  - **Validates: Requirements 4.5, 11.2, 11.3, 11.4, 11.5, 11.6, 11.8, 11.10**

- [ ] 20. Add concurrency limiting, timeouts, and configure Vercel Cron
  - Install `p-limit`
  - Wrap outbound HEAD requests in `app/api/health-check/route.ts` with a `p-limit(5)` concurrency limiter and a 10-second `AbortSignal.timeout(10_000)` per request
  - Return a 200 response with a summary JSON body (entries checked, confirmed broken, errors) so Vercel Cron does not suppress the response on partial failure
  - Create `vercel.json` with a cron entry calling `GET /api/health-check` on a weekly schedule (e.g., `"0 9 * * 1"`)
  - **Files / components likely affected:** `app/api/health-check/route.ts`, `vercel.json`
  - **Dependencies:** Task 19
  - **Acceptance criteria:** No more than 5 simultaneous outbound requests at any time; each request times out after 10 seconds; a single entry failure does not abort the batch; the route returns a 200 summary JSON; `vercel.json` cron schedule is valid and targets the health-check route
  - **Tests required:** unit tests simulating concurrent requests and timeout behavior
  - **Manual actions:** `CRON_SECRET` environment variable must be added to the Vercel project environment and to the Vercel Cron authorization header config in the dashboard
  - _Requirements: 11.1_

---

### Milestone 7: Quality and Release

- [ ] 21. Configure axe-core WCAG 2.1 AA accessibility CI checks
  - Install `@axe-core/playwright` or `@axe-core/react` (whichever integrates with the test runner in use)
  - Write accessibility test files for all public pages: `/directory`, `/directory/[id]`, `/map`, `/comparison`, `/data-sources`
  - Configure CI (GitHub Actions or equivalent) to run axe checks on each public page and fail the build on any WCAG 2.1 AA violation
  - **Files / components likely affected:** `tests/accessibility/`, `.github/workflows/ci.yml` (or equivalent CI config)
  - **Dependencies:** Tasks 10, 11.1, 12, 13, 14.1, 15.1
  - **Acceptance criteria:** Zero WCAG 2.1 AA violations on all five public pages in CI; CI workflow fails the build if any violation is found
  - **Tests required:** accessibility tests (axe-core)
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

- [ ] 22. Configure Lighthouse CI with LCP and CLS performance gates
  - Install and configure `@lhci/cli` with a `lighthouserc.json` targeting the Directory page, Entry detail page, and Map View
  - Set failure assertions: `largest-contentful-paint ≤ 2500ms`, `cumulative-layout-shift ≤ 0.1` on the simulated mid-range mobile profile
  - Add the Lighthouse CI step to the same CI workflow
  - **Files / components likely affected:** `lighthouserc.json`, `.github/workflows/ci.yml`
  - **Dependencies:** Task 21
  - **Acceptance criteria:** CI fails the build if LCP > 2.5s or CLS > 0.1 on any of the three target pages; Lighthouse CI results are uploaded as CI artifacts
  - **Tests required:** Lighthouse CI automated checks
  - _Requirements: 8.2, 8.3_

- [ ] 23. Write remaining property-based tests (Properties 9 count accuracy — Comparison View, and Property 12 finalization)
  - Write the Comparison View half of Property 9: generate random Entry datasets; assert the Comparison View Borough × Category cell counts match exact database counts for non-hidden, non-retired entries
  - Annotate: `Feature: opportunity-map, Property 9: count-accuracy-comparison`
  - Confirm Property 12 (round-trip fidelity, written in Task 17.1) covers the full field set; extend if any fields were added after Task 17.1 was written
  - Minimum 100 iterations per property
  - **Files / components likely affected:** `tests/properties/count-accuracy-comparison.test.ts`
  - **Dependencies:** Task 15, Task 17
  - **Accepts:** all property tests pass with ≥ 100 iterations
  - **Tests required:** property-based tests (Vitest + fast-check)
  - _Requirements: 3.1, 1.7, 6.3_

- [ ] 24. Write integration tests using the local Supabase dev stack
  - Write integration tests for:
    - Directory search with real query parameters end-to-end (covers Properties 1, 2, 7, 11)
    - Admin Entry create/edit/retire flow via Server Actions (covers Property 12)
    - Health check API route with mocked `fetch` for external URLs but real Supabase Postgres connection (covers Property 3)
    - Seed script loading a fixture JSON and validating the resulting database state (covers Property 5)
    - RLS policy enforcement: anon key cannot read hidden entries; service-role key can write health check fields
  - Each integration test suite applies fixtures before running and tears them down after
  - **Files / components likely affected:** `tests/integration/`
  - **Dependencies:** Tasks 7, 10, 11.1, 17.1, 18, 19.1
  - **Acceptance criteria:** All integration test suites pass against a local `supabase start` instance; each suite is isolated with fixtures; no test leaves residual data
  - **Tests required:** integration tests (Vitest + local Supabase)
  - _Requirements: 1.3, 1.4, 6.3, 10.5, 11.2_

- [ ] 25. Write deployment documentation and public README
  - Create `docs/deployment.md` listing every required environment variable (purpose and example format), Supabase project setup steps (create project, copy URL/keys, run migration, run seed), Vercel project setup steps (connect repo, add env vars, configure Cron secret), and seed script invocation (`npm run db:seed`)
  - Write `README.md` at the project root covering: project purpose, local dev quickstart (`supabase start`, `npm install`, `npm run dev`), how to run tests (`vitest --run`), how to run the seed script, and links to `docs/deployment.md` and `docs/local-dev.md`
  - **Files / components likely affected:** `docs/deployment.md`, `README.md`
  - **Dependencies:** all prior milestones
  - **Acceptance criteria:** A new team member can follow `README.md` and `docs/deployment.md` to run the app locally and deploy to Vercel without asking clarifying questions; all required environment variables are listed; seed script invocation is documented
  - **Tests required:** none (documentation review)
  - _Requirements: 10.3_

- [ ] 26. Final checkpoint — ensure all tests pass and CI is green
  - Run the full test suite: `vitest --run` (unit + property-based tests), integration tests, accessibility checks, Lighthouse CI
  - Verify all 12 property-based tests pass with ≥ 100 iterations each
  - Verify zero WCAG 2.1 AA violations on all public pages
  - Verify Lighthouse CI gates pass on Directory, Entry detail, and Map View
  - Resolve any failures before marking this task complete
  - Ensure all tests pass, ask the user if questions arise.
  - **Files / components likely affected:** any file with failing tests
  - **Dependencies:** Tasks 21–25
  - _Requirements: 7.1, 8.2, 8.3_

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP, but they validate correctness properties critical to data integrity and public trust in this application.
- Each task references specific requirements for traceability.
- Property-based tests are distributed across milestones close to the implementation tasks they validate — not deferred to Milestone 7 — so correctness errors are caught early.
- Seed delivery is split: the 10-entry development dataset (Task 6.2) unblocks all public UI work early, while the full 30–50 entry dataset (Task 8) is a release gate before public launch. Both require human research and manual verification and cannot be completed by a coding agent alone.
- URL validation (seed and admin form) checks syntax only via the WHATWG `URL` constructor. Live/reachable status is established by the Curator's manual browser-based verification when recording `last_verified_at`; automated Health Checks run separately and may legitimately return 403/429 for live sources.
- All property tests use the tag format `Feature: opportunity-map, Property N: short-title` and run a minimum of 100 iterations via fast-check.
- Checkpoints ensure incremental validation at natural breaks in the work.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2"] },
    { "id": 2, "tasks": ["3", "16.1"] },
    { "id": 3, "tasks": ["4", "6.1", "6.2"] },
    { "id": 4, "tasks": ["5"] },
    { "id": 5, "tasks": ["7", "9.1", "16.2", "17.1"] },
    { "id": 6, "tasks": ["9.2", "9.3", "9.4", "9.5", "10", "11.1", "12", "13", "17.2", "18"] },
    { "id": 7, "tasks": ["11.2", "11.3", "14.1", "15.1", "19.1"] },
    { "id": 8, "tasks": ["14.2", "14.3", "15.2", "19.2", "20", "23"] },
    { "id": 9, "tasks": ["21", "24"] },
    { "id": 10, "tasks": ["22"] },
    { "id": 11, "tasks": ["8"] },
    { "id": 12, "tasks": ["25"] },
    { "id": 13, "tasks": ["26"] }
  ]
}
```
