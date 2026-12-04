# Product Milestones

**Status:** Proposed execution plan

**Source of truth:** The two specs under `.kiro/specs/` named below

## Milestone map

| ID   | Outcome                                          | Depends on                 | Exit evidence                                                                                        |
| ---- | ------------------------------------------------ | -------------------------- | ---------------------------------------------------------------------------------------------------- |
| M0   | CI protects the existing product                 | Current repository         | Typecheck, ESLint, Vitest, build, migration, auth and RLS checks run on pull requests                |
| M1-A | One official source reaches approved publication | M0                         | Snapshot, candidate, deterministic diff, curator decision, entry/event publication, and tests        |
| M1-B | NYC visual foundation is implementable           | M0                         | Tokens, Pulse components, responsive/a11y states, and performance instrumentation                    |
| M2   | 5–10 manually verified actionable listings       | M1-A                       | Evidence-backed pilot inventory; no fabricated facts; second review of critical fields               |
| M3   | Opportunity Pulse is live                        | M1-A, M1-B                 | Homepage renders only approved public events with evidence and useful empty state                    |
| M4   | Living NYC map decision                          | M1-B, M2                   | MapLibre POC passes or fails documented adoption gates; Leaflet remains safe fallback                |
| M5   | Transparent personal radar                       | M2, M3                     | Local preferences, reason labels, privacy-safe share link, usability evidence                        |
| M6   | Assisted scale                                   | M2 operating metrics       | Additional adapters and optional AI proposals meet review accuracy threshold                         |
| M7   | Public launch readiness                          | M2–M6 as required by scope | V1 inventory, usability, accessibility, performance, security, operations, and deployment gates pass |

M1-A and M1-B run in parallel after M0. M3 is their first integration point.
M4 does not block directory or Pulse value. AI work cannot precede a measured
manual workflow.

## M0 — Quality gate

Requirements:

- run existing `typecheck`, `lint`, `test`, and production `build` commands;
- prove migrations apply to clean and existing local schemas without destructive
  replacement;
- test anonymous read boundaries and curator-only write boundaries;
- retain current auth claim rules based on trusted `app_metadata`.

Acceptance: required checks are documented, deterministic, and green in CI;
secrets are stored only in the deployment provider; no production mutation is
part of CI.

## M1-A — Intelligence vertical slice

Requirements and task order are defined in
`.kiro/specs/opportunity-intelligence-data-foundation/`. The slice uses one
source adapter and at least three synthetic fixtures. It reuses existing Entry
validation and curator authorization.

Acceptance: identical content produces no material event; a supported field
change produces a reviewable diff; ambiguous extraction cannot publish; only an
authorized curator can approve; publication is atomic and idempotent; public
Pulse queries return approved events attached to visible entries only.

## M1-B — Visual foundation

Requirements and task order are defined in
`.kiro/specs/opportunity-pulse-visual-experience/`. Production components must
work as semantic HTML without the map.

Acceptance: list and card prototypes pass keyboard and 320px checks; reduced
motion is honored; demo data is persistently labeled; budgets are measured
before MapLibre adoption.

## M2 — Pilot inventory

Create a 5–10 listing operational pilot, not a claim of launch coverage. Use
official sources, store evidence, and explicitly mark provider omissions.
Publish only open, rolling, or genuinely upcoming paid work/free training.

Acceptance: 100% have official source, verification date, status, age/service
eligibility, cost/pay state, deadline state, format, schedule state, and direct
next-step state; critical facts receive a second review.

## M3–M7 summary

- M3 validates whether change signals help people act, not merely browse.
- M4 validates MapLibre with evidence before replacing Leaflet.
- M5 tests privacy-safe matching and sharing before accounts or notifications.
- M6 adds automation only where measured curator work shows leverage.
- M7 applies the V1 PRD's full launch gate, including 40 actionable listings and
  the five-person usability test; the 5–10 pilot does not lower that bar.

## Smallest implementable next task

**M0.1 — Add the repository CI baseline.** Create one workflow that runs install,
format check, TypeScript, ESLint, Vitest, and production build using the existing
lockfile and scripts. Add a migration smoke-test job using a disposable local
Supabase database, then make the existing authorization tests required.

### M0.1 acceptance criteria

- Workflow runs for pull requests and pushes to the default branch.
- Dependencies use the lockfile and no new runtime dependency is installed.
- TypeScript, ESLint, formatting, all existing Vitest tests, and production
  build pass.
- Migration smoke test starts from a clean database and applies all committed
  migrations in order.
- Auth regression proves non-curators cannot reach curator operations.
- RLS regression proves anonymous users cannot read hidden/retired rows or
  write entries, and a curator can perform allowed writes.
- No production database, production secret, or real opportunity record is
  accessed.

### Exact files expected in the next implementation round

- `.github/workflows/ci.yml` — new
- `package.json` — add only named CI/integration commands if necessary
- `lib/auth/authorize.test.ts` — extend only if a required boundary is absent
- `lib/db/rls.integration.test.ts` — new
- `scripts/migration-smoke.sh` — new, if the workflow cannot express the check
  clearly without a repository script
- `README.md` — document required checks and local command

No application route, component, production data, or product schema should
change in M0.1.
