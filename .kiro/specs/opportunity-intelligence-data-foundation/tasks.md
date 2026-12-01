# Opportunity Intelligence Data Foundation — Tasks

## Dependency order

### [x] 0. Establish the shared quality gate

- Add CI for lockfile install, formatting, TypeScript, ESLint, Vitest, build,
  migration smoke, auth and RLS regression.
- Do not access production services or install a new runtime dependency.
- **Acceptance:** all checks are required and repeatable locally.
- **Files:** `.github/workflows/ci.yml`, targeted test/script/README updates.
- **Verification evidence (2026-11-30):** local format, TypeScript, ESLint,
  Vitest, production build, three-migration clean/upgrade smoke, and real-role
  RLS checks pass. Remote GitHub Actions status remains unverified until a
  workflow run completes.

### [x] 1. Add the minimal intelligence schema and RLS

- Define the four tables from `design.md` and one additive migration.
- Add immutable snapshot enforcement and least-privilege RLS.
- **Acceptance:** clean and upgrade migration tests pass; current Entry queries
  are unchanged; anonymous users cannot read operational records.
- **Depends on:** 0.
- **Verification evidence (2026-11-30):** migration `0003` passes clean and
  existing-row upgrade smoke tests; disposable-database tests prove snapshot
  immutability and real-role curator/anonymous RLS behavior.

### [x] 2. Implement versioned candidate contracts

- Add types, canonical normalization, validator reuse, fingerprints, and explicit
  unknown-state rules.
- **Acceptance:** canonical equivalent inputs fingerprint identically;
  contradictions fail closed; no public write occurs.
- **Depends on:** 1.
- **Verification evidence (2026-11-30):** contract unit tests cover canonical
  fingerprints, explicit unknowns, and fail-closed contradictory records.

### [x] 3. Implement snapshot capture

- Fetch only active registered sources with URL safety, time/size/redirect caps.
- Store immutable capture or structured failure; deduplicate body hashes.
- **Acceptance:** retries are idempotent; failures do not create candidates;
  secrets/cookies are absent.
- **Depends on:** 1, 2.
- **Verification evidence (2026-11-30):** capture tests cover unregistered and
  unsafe URLs, redirects, response limits, hashing, structured failures, and
  source/content-hash idempotency in PostgreSQL.

### [x] 4. Add the representative adapter and three fixtures

- Build the narrow DYCD SYEP adapter against a curator-confirmed canonical URL.
- Add synthetic baseline, material-change, and ambiguous fixtures with permanent
  test-only labels.
- **Acceptance:** baseline validates; changed fixture yields expected fields;
  ambiguous fixture fails closed; CI does not call the live page.
- **Depends on:** 2, 3.
- **Verification evidence (2026-11-30):** baseline, changed, and ambiguous
  synthetic fixtures run deterministically without a live network request. A
  real canonical source remains a curator decision for Task 8.

### [x] 5. Implement deterministic diff and event mapping

- Compare candidate material fields to the matched Entry.
- Produce `new`, `updated`, `no_change`, or `invalid` with evidence-linked diffs.
- **Acceptance:** whitespace/key order is nonmaterial; supported field changes
  are exact; unconfirmed deadlines never create urgency.
- **Depends on:** 2, 4.
- **Verification evidence (2026-11-30):** unit tests cover new, updated,
  no-change, invalid, canonical equivalence, and supported public event types.

### [x] 6. Build curator candidate review

- Add authenticated queue/detail UI and approve/reject actions.
- Show evidence, warnings, and before/after values; audit reviewer and time.
- **Acceptance:** anonymous and non-curator access is denied at route, action,
  and RLS layers; invalid/no-change candidates cannot be approved.
- **Depends on:** 1, 5.
- **Verification evidence (2026-11-30):** curator-only queue/detail routes and
  actions show evidence and diffs; integration tests prove trusted
  `app_metadata` RLS and rejection audit history.

### [x] 7. Publish atomically and expose the Pulse query

- Revalidate and write Entry/event/decision in one idempotent transaction.
- Add a public-safe query limited to approved events and visible Entries.
- **Acceptance:** forced failure rolls back all writes; repeat approval does not
  duplicate; hidden/retired/closed records emit nothing publicly.
- **Depends on:** 6.
- **Verification evidence (2026-11-30):** disposable-database tests prove
  rollback on forced event failure, repeat-approval idempotency, stale-write
  rejection, and suppression of hidden, retired, and closed Entry events.

### [ ] 8. Run the 5–10 listing operational pilot

- Select official sources, capture evidence, perform two-stage critical-field
  review, and publish only confirmed paid work/free training records.
- **Acceptance:** every record passes R9; omissions are explicit; audit sample
  finds no fabricated fact; pilot is labeled non-comprehensive.
- **Manual action:** curator browsing and verification are required.
- **Depends on:** 7.

### [ ] 9. Vertical-slice checkpoint

- Run all quality gates and document capture-to-publication evidence for one
  approved record, one no-change capture, one rejected/invalid capture, and a
  rollback test.
- **Acceptance:** every requirement R1–R10 is traceable to evidence; no
  production data was modified during testing.
- **Depends on:** 8.

## Deferred backlog

Additional adapters, generic extraction, AI proposals, deduplication clusters,
notifications, opportunity graph, embeddings, and account-based preferences are
not part of this spec.
