# Opportunity Intelligence Specification Package

**Compiled:** 2026-11-30

**Purpose:** Standalone package containing all V2 roadmap, milestone, visual,
data-foundation, and visual-experience deliverables.

## Contents

1. Product Roadmap V2
2. Visual Direction
3. Product Milestones
4. Data Foundation — Requirements
5. Data Foundation — Design
6. Data Foundation — Tasks
7. Visual Experience — Requirements
8. Visual Experience — Design
9. Visual Experience — Tasks

> This file is compiled from the individual source documents identified at each
> section boundary. The individual files remain the working sources for future
> edits.

---

<!-- Source: docs/PRODUCT_ROADMAP_V2.md -->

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

---

<!-- Source: docs/VISUAL_DIRECTION.md -->

# Visual Direction: Opportunity Pulse and Living NYC

**Status:** Proposed

**Constraint:** Production UI uses verified data; synthetic prototypes display a
persistent `Demo data` label.

## Product character

The interface should feel like an NYC public-service signal system: energetic,
specific, legible, and trustworthy. It should not resemble a speculative
trading terminal or imply that visual intensity equals opportunity quality.

## Design tokens

| Token              | Value                              | Use                            |
| ------------------ | ---------------------------------- | ------------------------------ |
| `--ink-950`        | `#101820`                          | Primary text and dark surfaces |
| `--paper-50`       | `#F7F4EC`                          | Warm page background           |
| `--signal-blue`    | `#1769E0`                          | Links and primary actions      |
| `--signal-cyan`    | `#4FD1C5`                          | Verified/new signal accent     |
| `--signal-amber`   | `#F4B740`                          | Deadline attention             |
| `--signal-coral`   | `#EF6A5B`                          | Closing/exception state        |
| `--borough-violet` | `#7656B5`                          | Secondary geographic accent    |
| `--line`           | `#D7D9D4`                          | Borders and separators         |
| `--radius-card`    | `18px`                             | Cards and panels               |
| `--shadow-lift`    | `0 12px 36px rgb(16 24 32 / 0.10)` | Focused elevation only         |

Color is never the only status channel. Every signal includes text and, where
useful, an icon or pattern. Text contrast must meet WCAG 2.2 AA.

## Typography

- Display: a locally hosted, high-character grotesk or the current system stack
  until licensing and performance are confirmed.
- UI/body: `Inter`, `Arial`, or system sans; 16px minimum body text.
- Data: tabular numerals for dates, pay, counts, and times.
- Avoid loading a font from a third-party tracking origin.

Suggested scale: 48/52 desktop and 36/40 mobile display; 32/38 section title;
24/30 card title; 18/28 lead; 16/24 body; 14/20 metadata.

## Opportunity Pulse homepage

1. **Action hero:** `Find paid work` and `Find free career training`; search is
   primary and the map is secondary.
2. **Pulse rail:** approved change-event cards with `Newly verified`,
   `Applications opened`, `Deadline changed`, or `Closing soon` labels.
3. **Decision grid:** open/rolling opportunities showing pay/free, age, format,
   deadline, and official next step.
4. **Living NYC preview:** a compact map paired with the same semantic list.
5. **Trust strip:** number recently verified, evidence policy, and limitations.

If there are no approved events, render a calm empty state rather than fallback
synthetic content.

## Components

### Opportunity card

- Type and application-status labels at the top.
- Title and provider as the strongest text hierarchy.
- Decision facts in a stable order: compensation/cost, age, schedule/format,
  service area, deadline.
- Explicit `Not confirmed` values remain visible.
- Primary action is the official apply/enroll step when available; listing
  detail remains a secondary action.
- Verification date and official source appear without opening an accordion.

### Change-event card

- Event type and human-readable time.
- Before/after values only for fields that materially changed.
- `Verified [date] from [official source]` evidence line.
- No claim of urgency unless a confirmed deadline supports it.

## Living NYC map

### Meaningful layers

- Verified opportunity points only; no borough-centroid placement.
- Application state: open, rolling, upcoming, closing soon.
- Type: paid work or free training.
- Recency: newly verified or materially changed.
- Optional service-area polygons only when the provider explicitly publishes
  that geography.

2.5D buildings are visual context at appropriate zoom, not data. Extrusion
height must never encode opportunity quantity or quality.

### Interaction

- Selecting a point opens a compact decision card and synchronizes the list.
- Filters and selected borough remain URL-backed.
- Keyboard users can operate equivalent controls and list results without
  traversing every map feature.
- `Show map` is optional on small screens; list results load first.
- A reset returns to the full result set without losing search text.

### MapLibre proof-of-concept gate

Adopt MapLibre only if the proof of concept demonstrates:

- accessible list parity and usable keyboard controls;
- acceptable mobile interaction on a representative low/mid-tier device;
- no regression to public data filtering or route behavior;
- documented tile/style licensing and attribution;
- production route JavaScript within the performance budget.

## Responsive layouts

- **320–767px:** single-column list; optional full-screen map sheet; persistent
  filters summary and 44px minimum targets.
- **768–1199px:** list/map toggle or 5/7 split when space allows.
- **1200px+:** 5/7 list-map composition; maximum readable text width remains
  constrained.
- Cards never depend on hover. Long provider names and `Not confirmed` content
  wrap without truncating essential facts.

## Motion and reduced motion

- Use 150–240ms transitions for focus, filter, and card state.
- Pulse animation may mark a newly arrived approved event once, then stops.
- With `prefers-reduced-motion: reduce`, remove map fly-to, parallax, pulsing,
  animated counters, and nonessential transforms.
- Live data updates never steal focus; announce material updates through a
  polite live region only after user initiation.

## Accessibility

- Target WCAG 2.2 AA for the complete find–compare–apply path.
- Maintain semantic headings, landmarks, visible focus, skip navigation, and
  descriptive actions.
- Dates use readable text and machine-readable `time` elements.
- Map, charts, and color encodings have equivalent semantic lists/tables.
- Test at 200% zoom, 320px width, keyboard-only, screen reader, forced colors,
  and reduced motion.

## Performance budget

Measured on production builds for the homepage, directory, detail, and map:

| Budget                            | Target                                              |
| --------------------------------- | --------------------------------------------------- |
| LCP at p75 mobile                 | <= 2.5s                                             |
| CLS at p75                        | <= 0.1                                              |
| INP at p75                        | <= 200ms                                            |
| Initial route JavaScript: non-map | <= 180KB gzip                                       |
| Initial route JavaScript: map     | <= 300KB gzip                                       |
| Hero media                        | <= 180KB, responsive and lazy except true LCP asset |

Budgets are gates, not guarantees; field performance is the final measure.

## Visual non-goals

- No 3D spectacle detached from a user decision.
- No red/green-only meaning, infinite motion, or opaque opportunity score.
- No heatmap interpreted as neighborhood quality, demand, or need.
- No synthetic opportunity presented as real.

---

<!-- Source: docs/PRODUCT_MILESTONES.md -->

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

---

<!-- Source: .kiro/specs/opportunity-intelligence-data-foundation/requirements.md -->

# Opportunity Intelligence Data Foundation — Requirements

**Status:** Proposed

**Scope:** Smallest source-to-publication vertical slice

**Primary user:** NYC resident ages 16–24 seeking paid work or free career training

## 1. Purpose

The system shall turn a curator-confirmed official source into an evidence-backed
listing candidate, show deterministic material changes for review, and publish
an approved listing and public change signal without autonomous claims.

## 2. Functional requirements

### R1 — Official source registry

1. A curator can register one canonical official source URL with a source name,
   adapter key, active state, and review cadence.
2. Only HTTP(S) public URLs are accepted; existing SSRF protections apply.
3. A source registry row is configuration, not proof that its content is current.

### R2 — Immutable capture

1. Every fetch stores the source, final URL, capture time, response metadata,
   content hash, and exact captured body required for audit/replay.
2. A stored snapshot cannot be updated or deleted through application workflows.
3. Fetch failures are recorded without creating a candidate or changing a
   public entry.
4. Secrets, cookies, authorization headers, and unrelated personal data are not
   stored in snapshot content or metadata.

### R3 — Representative adapter and fixtures

1. The first adapter targets a curator-confirmed official NYC DYCD SYEP page.
2. The adapter emits normalized candidate fields plus source evidence for every
   populated claim; absent claims become explicit `Not confirmed` states.
3. At least three clearly synthetic, test-only fixtures cover: a valid baseline,
   a material update, and ambiguous/invalid source content.
4. Test fixtures must never be displayed as production opportunities and must
   contain a `Demo data` or `Synthetic fixture` marker.

### R4 — Normalized candidate validation

1. Candidates use the current Entry validator wherever fields overlap.
2. A candidate identifies paid work or free career training; a paid training
   program is rejected from this workflow.
3. Application status, deadline state, direct next step, schedule, delivery
   format, and compensation/cost must use explicit unknown states.
4. Invalid or contradictory candidates remain reviewable as failed extraction
   records but cannot be approved or published.

### R5 — Deterministic change detection

1. The same canonical normalized fields always produce `no_change`, independent
   of object key order, whitespace-only differences, or capture time.
2. Material fields include title, provider, type, status, age/service
   eligibility, deadline, next-step URL, schedule, format, start/duration,
   compensation/cost, official URL, and source URL.
3. The diff stores field-level before/after values and evidence references.
4. Cosmetic source changes do not create a public event.
5. The first valid candidate is classified `new`; a matched changed candidate is
   `updated`; identical canonical content is `no_change`.

### R6 — Curator review

1. Only an authenticated user with `app_metadata.role = curator` can view full
   candidates or approve/reject them.
2. Review shows snapshot time, official URL, evidence, validation warnings, and
   each material before/after value.
3. The curator can approve, reject with a reason, or leave pending.
4. The reviewer and decision time are auditable.
5. AI confidence, when later introduced, cannot replace curator approval.

### R7 — Atomic approved publication

1. Approval writes the Entry and its public `opportunity_event` in one database
   transaction.
2. Approval revalidates the candidate at write time and is idempotent.
3. A rejected, invalid, or `no_change` candidate cannot emit a public event.
4. Updating an Entry preserves prior snapshots, decisions, and events.
5. Existing hidden/retired/closed public-query rules remain in force.

### R8 — Public Opportunity Pulse contract

1. Public queries return only approved events attached to visible, non-retired,
   non-closed Entries.
2. Allowed types are `newly_verified`, `applications_opened`,
   `deadline_changed`, and `closing_soon`.
3. Every event contains a readable summary, evidence date, official source name,
   Entry link, and changed fields safe for public display.
4. `closing_soon` is computed only from a confirmed deadline and a documented
   threshold; missing deadlines never produce urgency.
5. An empty Pulse returns an honest empty state, never synthetic fallback data.

### R9 — Initial 5–10 listing pilot

1. Curators select candidates from official NYC agency/provider sources.
2. Every listing is manually checked in a browser against its official source.
3. Critical fields—status, deadline, compensation/cost, and direct next step—
   receive a second review before publication.
4. Provider omissions are recorded as unknown; no opportunity, deadline,
   eligibility, compensation, or coordinate is invented.
5. Existing development seed rows are leads only and receive no automatic trust.

### R10 — Quality and operations

1. CI runs typecheck, ESLint, formatting, Vitest, production build, migration
   safety, auth regression, and RLS regression before vertical-slice changes merge.
2. Metrics include capture success, extraction validity, material-change rate,
   median review time, rejection reason, and stale pending count.
3. Logs contain identifiers and states, not snapshot bodies or secrets.

## 3. Non-functional requirements

- Current Next.js/React/TypeScript/Tailwind/Supabase/Drizzle architecture remains.
- Existing public routes and Entry reads remain backward compatible.
- Ingestion can be retried without duplicate snapshots, candidates, Entries, or
  public events for the same content hash and decision.
- The workflow is usable without an LLM or vector database.
- RLS denies anonymous access to snapshots, candidates, and review metadata.

## 4. Out of scope

- Autonomous publication, broad web crawling, embeddings, opportunity graph,
  notifications, user accounts, and sensitive profiles.
- Multiple source adapters, generalized scraping framework, PostGIS, or MapLibre.
- Lowering the V1 launch inventory from 40 to the 5–10 listing pilot.

## 5. Vertical-slice acceptance

Given one configured official source and the three fixtures, the system records
an immutable snapshot, produces a validated candidate, identifies no change or a
material field diff deterministically, allows only a curator to decide, publishes
approved data atomically, and exposes only the approved event through the public
Pulse query. Existing application tests and quality checks remain green.

---

<!-- Source: .kiro/specs/opportunity-intelligence-data-foundation/design.md -->

# Opportunity Intelligence Data Foundation — Design

## 1. Design decisions

- Extend the current PostgreSQL/Drizzle model; do not introduce MongoDB or a
  separate ingestion service.
- Store source evidence before normalized claims.
- Use deterministic parsing, normalization, validation, and diffing first.
- Reuse Entry validation, curator authorization, and public visibility rules.
- Keep four new tables; defer run, graph, embedding, and notification models.

## 2. Flow

```text
SourceRegistry
  -> fetch + sanitize
  -> immutable SourceSnapshot
  -> adapter.parse(snapshot)
  -> validate NormalizedCandidate + evidence
  -> compare with matched Entry
  -> OpportunityCandidate(new | updated | no_change | invalid)
  -> curator review
  -> transaction(Entry upsert + approved OpportunityEvent)
  -> public Pulse query
```

The existing health checker remains separate. Reachability may trigger review,
but it does not create content evidence or approve a change.

## 3. Minimal data model

### `source_registry`

`id`, `name`, `adapter_key`, `canonical_url`, `active`, `review_cadence_days`,
`created_at`, `updated_at`. Canonical URL is unique. Anonymous access is denied;
curator reads/writes are allowed.

### `source_snapshots`

`id`, `source_id`, `captured_at`, `requested_url`, `final_url`, `http_status`,
`content_type`, `content_hash`, `body`, `fetch_status`, `error_code`. Unique on
`(source_id, content_hash)`. Application roles may insert and read as required,
but no update/delete policy exists. Anonymous access is denied.

### `opportunity_candidates`

`id`, `snapshot_id`, `matched_entry_id`, `classification`, `normalized_data`
JSONB, `evidence` JSONB, `field_diff` JSONB, `validation_errors` JSONB,
`review_status`, `reviewer_id`, `reviewed_at`, `review_note`, timestamps. Unique
on `(snapshot_id, normalized_fingerprint)`. Anonymous access is denied.

JSONB is appropriate for the proposal/evidence envelope because it is staging
data, not the public query model. Approved fields are copied into typed Entry
columns. The application validates a versioned shape before any decision.

### `opportunity_events`

`id`, `entry_id`, `candidate_id`, `event_type`, `public_summary`,
`changed_fields` JSONB, `evidence_date`, `source_name`, `approved_at`,
`created_at`. Unique on `(candidate_id, event_type)`. Anonymous selection is
allowed only when the joined Entry is public; writes require curator authority.

## 4. Adapter interface

```ts
interface SourceAdapter {
  key: string;
  supports(source: SourceRegistry): boolean;
  parse(snapshot: SnapshotInput): ParseResult;
}

type ParseResult =
  | { ok: true; candidates: CandidateDraft[] }
  | { ok: false; code: string; warnings: string[] };
```

The DYCD SYEP adapter is narrow and versioned. Selectors or structured-data
paths are explicit. If required anchors disappear or multiple interpretations
are possible, it fails closed. It does not guess from unrelated page text.

## 5. Evidence and normalization

Each populated candidate field includes `snapshotId`, a locator (selector,
structured-data path, or heading), and a short source excerpt. Excerpts are
limited to what is necessary for audit. Normalization trims whitespace,
canonicalizes URLs and enum aliases, serializes dates to UTC, and sorts set-like
arrays. Unknown remains `Not confirmed`; it is not normalized to an empty value.

The normalized fingerprint hashes a stable, versioned serialization of material
fields. Snapshot body hash and normalized fingerprint serve different purposes:
a page may change without a listing changing.

## 6. Deterministic diff

```text
no matched Entry                 -> new
same normalized fingerprint     -> no_change
one or more material fields differ -> updated + field-level diff
validation/parser ambiguity      -> invalid
```

Change detection is pure and has no database or clock dependency. Event mapping
is conservative: opening status maps to `applications_opened`; confirmed
deadline mutation maps to `deadline_changed`; a first approved record maps to
`newly_verified`. `closing_soon` is derived at query/render time from a confirmed
deadline, not stored by the adapter.

## 7. Review and publication transaction

The admin review route uses existing curator middleware and rechecks authority
inside its server action. The approval transaction locks the candidate, rejects
an already-decided state, revalidates the versioned proposal, creates or updates
the Entry, inserts the event, and records the decision. A repeated request
returns the prior result without another event.

Approval does not bypass Entry lifecycle rules. A closing/closed update can
change visibility according to existing query rules; retire remains an explicit
curator action.

## 8. Pilot operating procedure

1. Curator records source selection and why it fits paid work/free training.
2. System captures source or curator uploads a sanctioned capture when automated
   retrieval is blocked.
3. Adapter/manual normalizer creates a candidate with evidence.
4. First curator checks all required fields.
5. Second reviewer checks status, deadline, compensation/cost, and direct URL.
6. Authorized approval publishes the record and event.
7. Curator schedules the next manual verification.

The pilot targets 5–10 records to validate operations. It does not claim borough
coverage and does not replace the V1 launch gate.

## 9. Security and privacy

- Fetch only registry-approved public HTTP(S) destinations using current URL
  safety rules, timeouts, size caps, redirect caps, and content-type allowlists.
- Strip scripts where not required for evidence and never execute source code.
- Do not store request credentials, response cookies, or tracking identifiers.
- RLS denies anonymous reads of operational tables; public events expose a safe
  projection only.
- Log hashes and identifiers, not full captured bodies.

## 10. Testing

- Unit: URL safety, normalization, fingerprints, diff, event mapping, validation.
- Fixture contract: baseline, changed, ambiguous fixtures for the first adapter.
- Integration: migration, RLS, snapshot immutability, idempotent approval, atomic
  Entry/event publication, public projection.
- Regression: existing auth, query visibility, seed validation, and health sweep.
- No live official site is required for deterministic CI.

## 11. Failure behavior

Network, parser, validation, and publication failures retain the last public
Entry unchanged. They create an operational error state for curator review.
Partial writes roll back. Uncertain extraction never changes public content.

---

<!-- Source: .kiro/specs/opportunity-intelligence-data-foundation/tasks.md -->

# Opportunity Intelligence Data Foundation — Tasks

## Dependency order

### [ ] 0. Establish the shared quality gate

- Add CI for lockfile install, formatting, TypeScript, ESLint, Vitest, build,
  migration smoke, auth and RLS regression.
- Do not access production services or install a new runtime dependency.
- **Acceptance:** all checks are required and repeatable locally.
- **Files:** `.github/workflows/ci.yml`, targeted test/script/README updates.

### [ ] 1. Add the minimal intelligence schema and RLS

- Define the four tables from `design.md` and one additive migration.
- Add immutable snapshot enforcement and least-privilege RLS.
- **Acceptance:** clean and upgrade migration tests pass; current Entry queries
  are unchanged; anonymous users cannot read operational records.
- **Depends on:** 0.

### [ ] 2. Implement versioned candidate contracts

- Add types, canonical normalization, validator reuse, fingerprints, and explicit
  unknown-state rules.
- **Acceptance:** canonical equivalent inputs fingerprint identically;
  contradictions fail closed; no public write occurs.
- **Depends on:** 1.

### [ ] 3. Implement snapshot capture

- Fetch only active registered sources with URL safety, time/size/redirect caps.
- Store immutable capture or structured failure; deduplicate body hashes.
- **Acceptance:** retries are idempotent; failures do not create candidates;
  secrets/cookies are absent.
- **Depends on:** 1, 2.

### [ ] 4. Add the representative adapter and three fixtures

- Build the narrow DYCD SYEP adapter against a curator-confirmed canonical URL.
- Add synthetic baseline, material-change, and ambiguous fixtures with permanent
  test-only labels.
- **Acceptance:** baseline validates; changed fixture yields expected fields;
  ambiguous fixture fails closed; CI does not call the live page.
- **Depends on:** 2, 3.

### [ ] 5. Implement deterministic diff and event mapping

- Compare candidate material fields to the matched Entry.
- Produce `new`, `updated`, `no_change`, or `invalid` with evidence-linked diffs.
- **Acceptance:** whitespace/key order is nonmaterial; supported field changes
  are exact; unconfirmed deadlines never create urgency.
- **Depends on:** 2, 4.

### [ ] 6. Build curator candidate review

- Add authenticated queue/detail UI and approve/reject actions.
- Show evidence, warnings, and before/after values; audit reviewer and time.
- **Acceptance:** anonymous and non-curator access is denied at route, action,
  and RLS layers; invalid/no-change candidates cannot be approved.
- **Depends on:** 1, 5.

### [ ] 7. Publish atomically and expose the Pulse query

- Revalidate and write Entry/event/decision in one idempotent transaction.
- Add a public-safe query limited to approved events and visible Entries.
- **Acceptance:** forced failure rolls back all writes; repeat approval does not
  duplicate; hidden/retired/closed records emit nothing publicly.
- **Depends on:** 6.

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

---

<!-- Source: .kiro/specs/opportunity-pulse-visual-experience/requirements.md -->

# Opportunity Pulse Visual Experience — Requirements

**Status:** Proposed

**Scope:** Opportunity Pulse, visual system, and Living NYC map proof of concept

## R1 — Primary task remains dominant

1. The homepage leads with `Find paid work` and `Find free career training`.
2. Pulse and map content support the find–compare–apply task and do not displace
   search, decision facts, or the official next step.
3. Existing public routes and no-account access remain available.

## R2 — Opportunity Pulse

1. Production Pulse cards render only approved events from the data-foundation
   public query.
2. Supported signals are newly verified, applications opened, deadline changed,
   and closing soon.
3. Cards display listing/provider, changed fact, evidence date, source, and link.
4. Missing approved events produce an honest empty state.
5. Synthetic prototypes show a persistent `Demo data` label in the section and
   each shared/captured view.

## R3 — Opportunity cards

1. Cards distinguish paid work from free training before detail navigation.
2. Stable decision facts include status, pay/free state, age, service area,
   format/schedule, deadline, and verification date.
3. `Not confirmed` is visible and never represented by a blank.
4. The direct official next step is primary when confirmed.

## R4 — NYC visual identity

1. Tokens, typography, color, spacing, radius, and motion follow
   `docs/VISUAL_DIRECTION.md`.
2. Visual signals never imply an opportunity score or borough ranking.
3. Status is not conveyed by color alone and meets WCAG 2.2 AA contrast.

## R5 — Living NYC map

1. Only verified coordinates become opportunity points; no centroid or inferred
   coordinate is allowed.
2. Meaningful layers encode type, application state, and verification/change
   recency, never neighborhood quality or opportunity abundance.
3. 2.5D buildings are context only and encode no product metric.
4. Selection synchronizes an accessible list and retains URL-backed filters.
5. The map is optional on mobile; complete results and actions remain in the list.

## R6 — MapLibre proof of concept

1. The current Leaflet production map remains until a measured proof of concept
   passes accessibility, performance, attribution, maintenance, and behavior gates.
2. The proof of concept may use synthetic geometry only with persistent demo labels.
3. A failed gate results in a documented decision to retain Leaflet.

## R7 — Responsive and accessible behavior

1. The full task works at 320px, 200% zoom, keyboard-only, forced colors, reduced
   motion, and with a screen reader.
2. Touch targets are at least 44 by 44 CSS pixels where applicable.
3. No essential action depends on hover, animation, drag, or map interaction.
4. Map and chart information has an equivalent semantic list/table.
5. Focus is visible and is not stolen by data refresh or map movement.

## R8 — Motion

1. Motion is brief, purposeful, and does not loop indefinitely.
2. Reduced-motion preference disables fly-to, parallax, pulse, animated counters,
   and nonessential transforms.
3. Newly loaded data is announced only when user-initiated and with polite status.

## R9 — Performance

1. Target p75 mobile LCP <= 2.5s, CLS <= 0.1, and INP <= 200ms.
2. Initial JavaScript targets are <= 180KB gzip for non-map routes and <= 300KB
   gzip for the map route.
3. Map code and heavy media are route-split/lazy-loaded.
4. Quality gates include production build, bundle review, Lighthouse, and field
   monitoring when deployed.

## R10 — Privacy and sharing

1. Visual analytics and personalization do not require a public account.
2. A later radar share link contains filters/listing IDs, not sensitive answers
   or identity.
3. No advertising tracker or precise user location is required.

## Acceptance

The production Pulse is evidence-backed; the semantic list completes the user
task without the map; the MapLibre decision is based on measured gates; and the
experience meets responsive, reduced-motion, accessibility, and performance
requirements without changing the product's privacy model.

---

<!-- Source: .kiro/specs/opportunity-pulse-visual-experience/design.md -->

# Opportunity Pulse Visual Experience — Design

## 1. Information architecture

```text
Homepage
├── decision hero
├── approved Opportunity Pulse
├── actionable opportunity cards
├── Living NYC preview + equivalent list
└── evidence and limitations

Directory -> Listing detail -> Official application/enrollment
Map <-> synchronized directory filters/list
```

The current directory remains the authoritative browsing surface. Pulse adds
time and change context; the map adds spatial context. Neither becomes a ranking.

## 2. Component model

- `OpportunityPulse`: server-rendered approved event collection and empty state.
- `ChangeEventCard`: event label, concise diff, evidence, source, Entry link.
- `OpportunityCard`: stable decision-fact order and official next-step action.
- `MapShell`: loading/error/unsupported boundary and optional mobile activation.
- `LivingMap`: client-only map rendering, layers, selection, viewport state.
- `OpportunityList`: semantic equivalent of currently visible map results.
- `DemoDataBanner`: persistent prototype marker, never dismissible in demos.

Components receive already-public projections; they do not fetch private
snapshots, candidate evidence, or reviewer details.

## 3. Homepage composition

Desktop uses an asymmetric editorial grid with strong NYC signal accents and
warm paper background. Mobile uses a single decision-first column. The hero has
two explicit intent actions and a short evidence promise. Pulse is horizontally
scrollable only if all cards remain keyboard reachable and snapping does not
trap input; otherwise use a responsive grid.

## 4. Card states

Cards support open, rolling, upcoming, closing soon, and not confirmed. Closed
cards are absent from default public results. Loading uses structural skeletons
without fake text. Error states retain navigation and a retry. Empty states say
why nothing is shown and offer a recovery action.

Change cards show field-level before/after only when both values are safe and
useful. They never expose internal review notes or long copyrighted excerpts.

## 5. Map architecture

The proof of concept isolates map-engine code behind a small interface so the
existing Leaflet map remains deployable:

```ts
interface OpportunityMapEngine {
  setData(features: PublicMapFeature[]): void;
  setFilters(filters: PublicFilters): void;
  select(id: string | null): void;
  destroy(): void;
}
```

MapLibre POC uses a licensed style, proper attribution, clustered verified
points, accessible external controls, and optional building extrusion. Filter
state stays in the URL and is owned outside the map engine. The semantic list is
rendered from the same filtered data, not derived from visible DOM markers.

## 6. Layers and encoding

- Point shape/text label: paid work vs free training.
- Badge and point outline: open, rolling, upcoming, closing soon.
- Recency halo/pattern: approved newly verified/materially changed event.
- Borough boundary: neutral selection only.
- Buildings: fixed neutral extrusion at appropriate zoom.

Counts may be displayed as catalog counts with the existing limitation. Density,
color, and height cannot imply access, quality, demand, or need.

## 7. State and URLs

Search, type, age, service area, format, status, and selected borough are
URL-backed. Map viewport may remain transient unless sharing it helps the task.
Opening a detail and returning preserves filters. Browser-local radar preferences
are optional and clearly erasable; no server profile is created.

## 8. Accessibility implementation

- Server-render headings, cards, actions, empty states, and Pulse content.
- Provide skip links to results/map and an announced result count.
- Keep a visible focus ring above map canvas layers.
- Offer map zoom/selection controls as labeled buttons and no keyboard trap.
- Use `aria-live="polite"` only for user-initiated filter/result changes.
- Respect reduced motion in CSS and map camera options.

## 9. Performance design

- Server-render decision content; hydrate only interactive filters and map.
- Dynamically import the map below the fold or after mobile activation.
- Avoid Three.js and duplicate visualization engines.
- Use vector tiles within provider limits, request only needed layers, and cap
  point payloads through server-side public projections.
- Measure route chunks in production build and Lighthouse CI.

## 10. Testing and decision record

- Component tests for event/card states, explicit unknowns, actions, and demo label.
- Interaction tests for filter/list/map synchronization and focus behavior.
- Automated axe plus manual keyboard, screen reader, zoom, forced-color, and
  reduced-motion checks.
- Visual regression at 320, 768, 1280, and 1440px.
- Lighthouse/bundle budgets on production build.
- MapLibre adoption record documents measurements, style/tiles licensing,
  operational cost, regressions, and adopt/retain decision.

## 11. Production data boundary

Production components accept only the public approved-event and Entry projections.
Storybook, screenshots, prototypes, and fixtures use synthetic data bearing the
permanent demo label. A build-time assertion should prevent demo records from
being imported into production routes.

---

<!-- Source: .kiro/specs/opportunity-pulse-visual-experience/tasks.md -->

# Opportunity Pulse Visual Experience — Tasks

## Dependency order

### [ ] 0. Pass the shared quality gate

- Require the CI baseline from data-foundation Task 0.
- **Acceptance:** current UI passes typecheck, lint, tests, and production build.

### [ ] 1. Encode visual tokens and primitive states

- Add approved colors, typography, spacing, focus, motion and reduced-motion
  tokens without redesigning every route.
- Add primitives for signal labels, explicit unknown values, evidence lines, and
  the non-dismissible demo banner.
- **Acceptance:** WCAG contrast passes; forced colors and reduced motion work;
  production routes cannot import demo records.
- **Depends on:** 0.

### [ ] 2. Build Opportunity Pulse components with demo fixtures

- Implement server-friendly Pulse, event card, empty, loading, and error states.
- Use only clearly synthetic fixtures with a persistent `Demo data` label.
- **Acceptance:** all event types and states have component tests; no synthetic
  claim appears without the label; keyboard order is logical at 320px.
- **Depends on:** 1.

### [ ] 3. Integrate approved public events

- Connect Pulse to the data-foundation public query and add it to the homepage.
- Preserve the decision hero and primary directory actions.
- **Acceptance:** only approved events for visible Entries render; empty state
  is honest; source/evidence date and Entry link are present.
- **Depends on:** Data Foundation Task 7, Visual Task 2.

### [ ] 4. Refine opportunity cards and responsive composition

- Apply stable decision-fact order, official next-step hierarchy, responsive
  grids, and explicit unknown states to homepage/directory cards.
- **Acceptance:** paid/free distinction and critical facts are scannable without
  detail navigation; no hover-only action; 320px and 200% zoom pass.
- **Depends on:** 1.

### [ ] 5. Build an isolated MapLibre proof of concept

- Implement verified points, selection, filters, clusters, neutral 2.5D
  buildings, and synchronized semantic list behind a POC route/flag.
- Use labeled demo data until verified coordinates are available.
- **Acceptance:** attribution/license documented; no centroid coordinates;
  equivalent list works without map; existing `/map` remains intact.
- **Depends on:** 1, 2.

### [ ] 6. Measure MapLibre adoption gates

- Run accessibility, mobile interaction, production bundle, Core Web Vitals,
  route behavior, and maintenance review against the current Leaflet route.
- **Acceptance:** decision record says adopt or retain with measurements. A failed
  gate keeps Leaflet; adoption is not presumed.
- **Depends on:** 5.

### [ ] 7. If approved, migrate the production map incrementally

- Replace the engine behind the isolated interface while preserving URL filters,
  public API rules, accessible list, and current route.
- **Acceptance:** verified-coordinate and visibility regressions pass; budgets
  pass; rollback to Leaflet remains documented.
- **Depends on:** 6 adopt decision, verified-coordinate pilot data.

### [ ] 8. Validate with users and production telemetry

- Include Pulse comprehension and map/list choice in the five-person usability
  test; measure directory task completion, official handoff, and performance.
- **Acceptance:** visual changes do not reduce core task success; participants can
  explain evidence and change signals; accessibility blockers are resolved.
- **Depends on:** 3, 4; map portion depends on 7.

## Deferred

Shareable radar implementation, animated citywide broadcasts, advanced deck.gl
layers, and personalization wait for a verified pilot inventory and transparent
matching contract.
