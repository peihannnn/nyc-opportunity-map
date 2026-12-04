# M0.1 Implementation Report

**Milestone:** Repository CI Baseline and Engineering Quality Gate

**Date:** 2026-11-30

**Status:** Locally and remotely verified

## 1. Initial baseline

The repository was on branch `main` with the prior planning/specification work
still uncommitted. That work was preserved.

| Check                    | Initial result     | Evidence                                                                                                                                      |
| ------------------------ | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Package/runtime          | Observed           | npm with committed `package-lock.json`; local Node `v26.13.0`; README supports Node 20+                                                       |
| TypeScript               | Pass               | `npm run typecheck`, exit 0                                                                                                                   |
| ESLint                   | Pass               | `npm run lint`, exit 0                                                                                                                        |
| Vitest                   | Pass               | 31 files, 283 tests                                                                                                                           |
| Production build         | Pass with warning  | 15 routes built; Next.js warned that `/Users/brooke/package-lock.json` caused workspace-root inference                                        |
| Formatting               | Fail, pre-existing | Nine files failed Prettier: `docs/local-dev.md`, three TypeScript files, `supabase/config.jsonc`, and four generated migration metadata files |
| CI                       | Missing            | No `.github/workflows` file existed                                                                                                           |
| Migrations               | Observed           | Three ordered migrations: base schema, RLS, actionable listing fields                                                                         |
| RLS integration coverage | Missing            | Unit authorization tests existed, but no test exercised real `anon`/`authenticated` database roles                                            |

The existing Vitest configuration already included database-backed seed and
query integration tests and serialized test files to protect the shared local
database.

## 2. Files changed

### M0 implementation

- `.github/workflows/ci.yml` — pull request and `main` quality gate.
- `scripts/migration-smoke.ts` — localhost-only clean/upgrade migration safety.
- `lib/db/rls.integration.test.ts` — real-role RLS regression coverage.
- `package.json` — `test:db` and `db:migration:smoke` scripts.
- `supabase/seed.sql` — intentional empty seed so isolated stacks start without
  fabricated or destructive listing data.
- `.prettierignore` — excludes generated Drizzle migration metadata.
- `README.md` — CI, local validation, database testing, and troubleshooting.
- Data-foundation and visual-experience `tasks.md` — Task 0 marked complete with
  local evidence and an explicit remote-CI caveat.

### Mechanical formatting required by the quality gate

- `docs/local-dev.md`
- `lib/auth/authorize.ts`
- `lib/seed/seed-dev.validate.test.ts`
- `scripts/seed.ts`
- `supabase/config.jsonc`

These are formatting-only changes. Application behavior, product schema, routes,
and production data were not changed. The four generated migration metadata
files were ignored instead of mechanically rewriting generated content.

## 3. Implementation decisions

### One fail-fast workflow

CI uses Node 20, `npm ci`, the committed lockfile, and existing project scripts.
It runs formatting, TypeScript, ESLint, an isolated Supabase stack, migration
safety, the complete Vitest suite, and the production build. Failures are not
suppressed. Supabase teardown uses `if: always()`.

### Local-only migration safety

The migration script rejects any database host other than `localhost`,
`127.0.0.1`, or `::1`. It creates random disposable databases and drops them in
a `finally` block. A small `auth.jwt()` compatibility shim is installed only in
those temporary databases because Supabase system schemas are database-local.

The clean path applies all three migrations in lexical order and verifies the
Entry table, RLS state, and four Entry policies. The upgrade path applies the
base schema/RLS, inserts a sentinel record, applies the actionable-fields
migration, and verifies that the record and new default survive.

### Real RLS roles, not service bypass

The RLS integration suite connects as the local Postgres administrator only to
create and clean fixtures, then uses `SET ROLE anon` and `SET ROLE authenticated`
for assertions. JWT claims are supplied through `request.jwt.claims`, matching
the policy's `auth.jwt()` behavior. The suite proves:

- anonymous reads exclude hidden and retired records;
- anonymous inserts fail with SQLSTATE `42501`;
- authenticated non-curators see no Entry rows and cannot insert;
- `user_metadata.role = curator` grants no authority;
- trusted `app_metadata.role = curator` permits intended reads and writes.

### Formatting baseline

Human-maintained files were formatted. Generated Drizzle metadata was added to
`.prettierignore`; no generated migration representation was rewritten merely
to make CI green.

## 4. Tests executed

| Command                      | Result                                                         |
| ---------------------------- | -------------------------------------------------------------- |
| `npm run format:check`       | Pass                                                           |
| `npm run typecheck`          | Pass                                                           |
| `npm run lint`               | Pass                                                           |
| `npm run db:migration:smoke` | Pass: 3 migrations, clean initialization, existing-row upgrade |
| `npm run test:db`            | Pass: 3 files, 19 tests                                        |
| `npm test`                   | Pass: 32 files, 286 tests                                      |
| `npm run build`              | Pass: optimized production build and 15 routes                 |
| `git diff --check`           | Pass                                                           |

## 5. Exact pass/fail results

Final local verification has no failing required check. Vitest reports 32 passed
files and 286 passed tests. The production build compiled, type-checked,
generated all static pages, and completed route tracing.

Two non-failing warnings remain:

1. Vitest reports the upstream Vite CommonJS Node API deprecation warning.
2. Next.js detects a second `/Users/brooke/package-lock.json` outside the
   repository and warns about inferred workspace root. The external file was
   not modified because it is outside project scope.

Remote GitHub Actions run
[`46566630362`](https://github.com/peihannnn/nyc-opportunity-map/actions/runs/46566630362)
completed successfully against commit `916387e`. Its `Quality gate` job passed
every step: checkout, Node 20 setup, locked dependency installation, formatting,
TypeScript, ESLint, isolated Supabase startup, ephemeral environment export,
clean/upgrade migration verification, the complete Vitest suite, production
build, and Supabase teardown.

## 6. Remaining blockers

- No M0 quality-gate blocker remains.
- The Next.js external-lockfile warning remains and should be handled separately
  only if the workspace owner wants to configure `outputFileTracingRoot` or
  remove the unrelated external lockfile.
- The local Supabase CLI's telemetry file write was blocked by the managed
  sandbox during a direct CLI status attempt. Database commands were rerun with
  explicit permission against the local-only database and passed.

## 7. GitHub Actions verification status

**Verified passing.** Run
[`46566630362`](https://github.com/peihannnn/nyc-opportunity-map/actions/runs/46566630362)
started at 2026-12-01 03:11:03 UTC and completed at 03:13:51 UTC. The required
`Quality gate` job concluded `success`; no failing step was skipped or suppressed.
The pull request remains open and unmerged.

## 8. Readiness for M1-A and M1-B

M0.1 is locally and remotely ready. M1-A data-foundation implementation and M1-B
visual-token work may begin in a separately authorized implementation round.
This pull request must still receive normal review and must not be merged as part
of M0 verification.

The recommended next implementation task is M1-A Task 1: add the minimal
intelligence schema and RLS in one additive migration, with clean/upgrade and
real-role regression coverage extending the M0 harness.
