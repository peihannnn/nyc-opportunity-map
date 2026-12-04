# M1-A — Opportunity Intelligence Data Foundation

**Date:** 2026-12-01
**Branch:** `feature/m1-intelligence-pulse` (stacked on `feature/m0-quality-gate`)
**Status:** Implemented and locally verified; remote CI pending

## Completed in this implementation

Tasks 1–7 of the approved data-foundation spec are implemented: additive
intelligence schema and least-privilege RLS; versioned normalized candidates;
bounded, registered-source capture; a deterministic DYCD SYEP adapter contract
with three synthetic fixtures; material-change classification; curator queue,
evidence and before/after review; atomic publication; and the public Opportunity
Pulse projection.

The capture-to-candidate pipeline is exercised end to end against a disposable
local database. Publication revalidates candidate data inside a transaction,
locks candidate and matched Entry rows, rejects stale candidates, and records
review and event data atomically. Repeated approval returns the existing event.
Snapshot rows reject mutation. Anonymous event reads are filtered by the
attached Entry's visibility, retirement, and application status.

## Architecture and database decisions

- Kept Next.js, React, TypeScript, Supabase PostgreSQL, and Drizzle.
- Added four tables in `0003_opportunity_intelligence.sql` with indexes,
  constraints, immutable snapshot trigger, and curator/public RLS policies.
- Kept snapshots and review records inaccessible to anonymous users. The public
  projection returns only event summaries and decision facts for visible Entries.
- Capture follows registered active HTTP(S) sources, validates redirects,
  bounds request time and response size, hashes content, and deduplicates by
  source and content hash.
- Candidate normalization is versioned and fingerprints canonical field data.
  The initial adapter accepts an explicit structured source payload and fails
  closed on ambiguous content.

The adapter and synthetic fixtures are verified offline. The real canonical
DYCD source URL and a 5–10 listing pilot still require curator source selection
and browser verification; no live listing facts were created or published.

## Files changed

- `lib/db/schema.ts`, `supabase/migrations/0003_opportunity_intelligence.sql`
- `lib/intelligence/` — contracts, source capture, adapter, deterministic diff,
  pipeline, publication, queries, and tests
- `app/admin/intelligence/` and `app/admin/page.tsx` — curator review workflow
- `data/fixtures/intelligence/` — labeled synthetic fixtures only
- Both data and visual `tasks.md` files — completion evidence for Tasks 1–7

## Verification results

| Check                        | Result                                                          |
| ---------------------------- | --------------------------------------------------------------- |
| `npm run format:check`       | Pass                                                            |
| `npm run typecheck`          | Pass                                                            |
| `npm run lint`               | Pass                                                            |
| `npm run db:migration:smoke` | Pass: 4 ordered migrations, clean init and existing-row upgrade |
| `npm run test:db`            | Pass: 3 files, 19 tests                                         |
| `npm test`                   | Pass: 35 files, 308 tests                                       |
| `npm run build`              | Pass: optimized production build                                |
| `git diff --check`           | Pass                                                            |

The publication integration suite includes seven disposable-database tests for
idempotent capture, capture-to-candidate, real-role RLS, atomic/idempotent
publication, rollback on injected event failure, snapshot immutability, stale
candidate rejection, audit history, and hidden/retired/closed event suppression.

## Remaining work and next milestone

Tasks 8–9 remain: curator-selected official sources, manual two-person
verification of critical facts, 5–10 listings, and an end-to-end pilot checkpoint
with real source evidence. Until those occur, the product makes no claim of a
comprehensive or live verified inventory. Remote CI will be reported after the
stacked pull request's GitHub Actions run completes.
