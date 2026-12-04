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
