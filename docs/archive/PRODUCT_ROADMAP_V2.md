# Product Roadmap V2: Two Coordinated Tracks

**Status:** Proposed planning baseline

**Date:** 2026-11-30

**Primary user:** An NYC resident ages 16–24 seeking paid work or free career training

## Outcome

Opportunity Map becomes a privacy-first Opportunity Intelligence Platform: a
young New Yorker can see what is actionable, what changed, and what to do next,
while a curator can trace every published claim to an official source.

The roadmap replaces a large sequential feature plan with two tracks that share
quality gates and meet at small integration points.

## Evidence-backed baseline

| Area                  | Status                   | Repository evidence                                                                                                        | Decision                                                                                                                  |
| --------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Public discovery      | Completed foundation     | `/directory`, detail, map, comparison, API, source and product routes exist                                                | Preserve routes; make directory more decision-oriented                                                                    |
| Actionable fields     | Partial                  | Entry schema/form/cards/details contain status, deadline, next-step URL, schedule, format, and compensation                | Keep explicit `Not confirmed`; add age, opportunity type, service area, start/duration, and training-cost structure later |
| Curator workflow      | Partial                  | Curator auth and create/edit actions exist; dashboard exposes source health                                                | Add candidate review, approve/reject, close, retire, and reverify operations                                              |
| Reliability           | Partial                  | Weekly bounded source URL health sweep exists                                                                              | Health is not content verification; add immutable captures and material-change review                                     |
| Data supply           | Missing launch inventory | Development seed has 10 records; all statuses are `Not confirmed`, none has a direct next-step URL or verified coordinates | No seed entry is promoted without fresh manual verification                                                               |
| Intelligence pipeline | Missing                  | No registry, snapshot, adapter, candidate, diff, or publication-event model                                                | Build one-source vertical slice before AI extraction                                                                      |
| Visual experience     | Partial                  | Leaflet map and accessible list exist                                                                                      | Establish an NYC visual system; run a MapLibre proof of concept before migration                                          |
| Personalization       | Missing                  | Public use is stateless and account-free                                                                                   | Start with browser-local preferences; no sensitive profile                                                                |
| Quality delivery      | Partial                  | Vitest, fast-check, strict TypeScript, lint and build scripts exist; no CI workflow                                        | Add CI and auth/RLS/migration regression gates first                                                                      |

## Shared principles

1. Official evidence precedes a public claim.
2. Unknown facts remain visibly unknown.
3. Automation proposes; a curator publishes.
4. Matching is explainable and does not determine eligibility.
5. The list experience remains complete without the map.
6. Synthetic prototype data is visibly labeled `Demo data`.
7. No framework or database migration is part of this roadmap.

## Track A — Data and Intelligence

### A0. Delivery guardrail

Add one CI workflow for TypeScript, ESLint, Vitest, production build, migration
safety, and authentication/RLS regression checks. A0 protects both tracks and
is the first implementation dependency.

### A1. Verified-source vertical slice

Implement one configured official-source adapter and this complete flow:

```text
official source -> immutable snapshot -> normalized candidate
-> deterministic diff -> curator decision -> entry + public change event
-> Opportunity Pulse
```

The first adapter targets a curator-confirmed official NYC DYCD Summer Youth
Employment Program page. Its URL is configuration, not a hard-coded data claim.
Three clearly synthetic test fixtures cover baseline, material change, and
ambiguous/invalid content. Production captures must contain only fetched source
material.

Minimum persistence:

- `source_registry`: official source identity, adapter key, canonical URL, state;
- `source_snapshots`: immutable capture metadata, content hash and captured body;
- `opportunity_candidates`: normalized proposal, evidence, deterministic diff,
  match target and review state;
- `opportunity_events`: approved, public-safe change event.

No ingestion-run, graph, embedding, notification, or duplicate-cluster table is
needed for this slice.

### A2. Curated launch inventory

Build an initial 5–10 listing pilot before scaling toward the V1 launch gate.
Curators will:

1. select official NYC agency or provider pages for paid work or genuinely free
   career training;
2. verify status, age/service eligibility, schedule, compensation/cost,
   deadline, and direct next step in a browser;
3. save the source capture and quote/selector evidence for each populated fact;
4. enter `Not confirmed` where the provider did not publish a fact;
5. have a second review for application status, deadline, compensation/cost,
   and direct URL before publication.

Existing seed rows are research leads only. No opportunity, deadline,
eligibility, compensation, or coordinate may be inferred or fabricated.

### A3. Repeatable source operations

Add two or three source adapters, conservative deduplication suggestions,
reverification queues, and audit metrics. Material changes always require human
approval. A source-health response is never treated as proof that content is
current.

### A4. Transparent matching and briefing

Offer local, optional preferences for age, service area, format, type, and
timing. Return reason labels such as `Matches your age range` and `Open now`.
Generate a weekly briefing only from approved records and approved events.

### A5. AI-assisted extraction

After measured manual extraction quality, allow an LLM to propose normalized
fields with source evidence and confidence. It cannot publish, infer protected
traits, or replace deterministic validation and change detection.

## Track B — Visual Experience

### B0. NYC visual foundation

Apply the tokens, typography, components, responsive behavior, accessibility,
and performance budget in `docs/VISUAL_DIRECTION.md`. Preserve the existing
public routes and semantic list flow.

### B1. Opportunity Pulse

Add a homepage section fed only by approved events: newly verified,
applications opened, deadline changed, and closing soon. Every card links to a
public listing and states its evidence date. Empty state explains that no recent
verified changes are available.

### B2. Living NYC map proof of concept

Evaluate MapLibre against Leaflet with 2.5D buildings, point clustering, and
meaningful state layers. No production migration occurs until the proof of
concept meets accessibility, mobile performance, bundle, and maintenance gates.
No heatmap implies opportunity quality, demand, or neighborhood ranking.

### B3. Personal opportunity radar

Create a shareable, privacy-safe view of matching approved opportunities.
Default links contain filter criteria, not identity or sensitive responses.
Sharing remains optional and useful without an account.

## Coordination and dependencies

```text
A0 Quality gate
├── A1 Source vertical slice ── A2 Pilot inventory ── A3 Operations ── A4/A5
└── B0 Visual foundation ────── B1 Pulse ─────────── B2 map POC ──── B3 radar
                                  ▲
                                  └── approved events from A1
```

A1 and B0 may proceed in parallel after A0. B1 design may start with labeled
demo data, but production Pulse requires A1 approved events. B2 may use labeled
demo geometry; production opportunity layers require verified coordinates from
A2/A3. B3 requires A4's transparent matching contract.

## Scope controls

- Keep Next.js, React, TypeScript, Tailwind, Supabase PostgreSQL, Drizzle, auth,
  RLS, and existing routes.
- Do not adopt MERN, MongoDB, Svelte, SvelteKit, or Three.js.
- Treat MapLibre as a measured proof of concept, not an assumed migration.
- PostGIS is deferred until verified point/polygon queries exceed current
  Postgres needs.
- Do not add accounts, sensitive profiles, or autonomous publishing.

## Success measures

- Inventory: percentage of public listings actionable and verified within the
  target cadence.
- Trust: percentage of populated decision fields with stored evidence.
- Utility: qualified application handoffs per verified listing.
- Operations: median capture-to-review time and stale-candidate backlog.
- Comprehension: usability participants correctly explain status, deadline, and
  next step.
- Visual quality: Pulse engagement without a reduction in directory task
  completion, accessibility, or mobile performance.

## First implementation decision

Implement A0 first. It is the smallest safe task: one CI workflow using commands
the repository already exposes, plus targeted migration and auth/RLS regression
coverage. Then implement A1 as the first product vertical slice.
