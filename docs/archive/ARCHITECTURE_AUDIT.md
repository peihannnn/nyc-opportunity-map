# NYC Opportunity Map: Architecture Audit

**Audit date:** November 30, 2026  
**Repository baseline:** `97d52eb` (`feat: add actionable opportunity details`)  
**Scope:** Repository architecture, data lifecycle, reliability, security, testing,
deployment, and Kiro specification alignment

## Executive assessment

Opportunity Map is a well-structured Next.js application with unusually strong
trust and data-integrity foundations for an early product. The current system is
not a MERN application and has no Svelte or AI runtime. It is a React 19 / Next.js
15 application backed by Supabase Postgres, Drizzle ORM, Supabase Auth, Leaflet,
Recharts, and a small failure-tolerant source-health worker.

The architecture should be extended, not replaced. The main constraint is not
framework capability. It is the product data layer: the development inventory has
only 10 records, all 10 have an application status of `Not confirmed`, none has a
direct next-step URL, and none has coordinates. That means advanced maps,
recommendations, briefings, and alerts would currently amplify incomplete data.

The highest-value architectural move is to create a durable opportunity
intelligence pipeline: source adapters, candidate records, source snapshots,
field-level changes, duplicate decisions, and a curator review queue. MapLibre,
PostGIS, embeddings, and LLM-assisted extraction should follow that foundation.

## Evidence labels

- **Verified:** Observed directly in repository code, configuration, migrations,
  tests, or the development dataset.
- **External:** Confirmed in current official project documentation.
- **Assumption:** A reasonable planning premise that still needs validation.
- **Recommendation:** Proposed future state; not present in the application.

## Current system context

```text
Public visitor
  -> Next.js App Router pages
     -> server-only query wrappers
        -> Drizzle ORM
           -> Supabase PostgreSQL + RLS

Curator
  -> Supabase Auth session
     -> Next.js middleware + trusted app_metadata role check
        -> validated Server Actions
           -> Drizzle writes to PostgreSQL

Vercel Cron
  -> secret-protected health-check Route Handler
     -> bounded source probes
        -> conservative classification
           -> health state + curator review queue

Map visitor
  -> client-side /api/entries request + static borough GeoJSON
     -> React Leaflet + OpenStreetMap raster tiles
```

## 1. Frontend architecture

### Verified findings

- **Framework:** Next.js 15.5 App Router with React 19.1 and strict TypeScript.
- **Rendering:** Public directory and comparison content primarily use React
  Server Components. Interactive filters and maps use Client Components.
- **Styling:** Tailwind CSS 3.4 with a small global CSS layer and no separate
  component library or design-token package.
- **Public routes:** `/`, `/directory`, `/directory/[id]`, `/map`,
  `/comparison`, `/compare`, `/data-sources`, and `/product`.
- **Admin routes:** `/admin/login`, `/admin`, `/admin/entries/new`, and
  `/admin/entries/[id]`.
- **State model:** Directory filters are URL-backed and stateless. There is no
  public account, profile, saved list, or personalization store.
- **Accessibility patterns:** Semantic controls, visible focus states, keyboard
  borough controls, minimum touch targets, source labels, and a text alternative
  to mapped data are present in the UI.
- **Visual design:** The landing and product-story pages use blue/indigo
  gradients, white cards, strong headings, and accessible public-service copy.
  The directory is utilitarian and card-led rather than an intelligence
  dashboard.

### Strengths

1. Server-first rendering keeps public pages understandable and limits client
   JavaScript outside interactive areas.
2. URL state makes search reproducible, shareable, and privacy-preserving.
3. Public components expose sources, verification dates, uncertainty, and
   actionable fields rather than hiding missing information.
4. The map already includes a non-map fallback, so a future renderer can be
   replaced without removing the accessible information path.

### Gaps

- The implemented filters still reflect the older broad directory taxonomy:
  borough, category, stage, and cost. The new V1 PRD calls for paid-work versus
  free-training intent, age, service area, delivery format, and status.
- The landing page still emphasizes six broad resource types rather than the two
  V1 entry points: paid work and free career training.
- There is no saved opportunity radar, comparison tray, notification preference,
  briefing surface, or transparent recommendation explanation.
- There is no performance mode for a future GPU-heavy map.
- There is no automated browser accessibility or visual-regression suite.

## 2. Backend architecture

### Verified findings

The backend is a Backend-for-Frontend inside Next.js, not a separate Express
service.

- `app/api/entries/route.ts` exposes a read-only, filtered map-data endpoint.
- `app/api/health-check/route.ts` runs the weekly source-health sweep and
  authenticates with a constant-time bearer-secret comparison.
- Admin creates and edits use Next.js Server Actions with an injectable,
  testable core.
- Server-only wrapper modules bind application database clients; pure query and
  decision modules receive dependencies explicitly for testing.
- Next.js middleware refreshes Supabase sessions and protects `/admin` using the
  trusted `app_metadata.role = curator` claim.

### Strengths

- There is no unnecessary second API server.
- Authorization, validation, and writes are separated into testable layers.
- Failures from one health probe do not abort the complete sweep.
- The public API returns a deliberately reduced map projection.

### Gaps

- No ingestion API, job queue, candidate-review service, snapshot store, change
  event store, notification service, or AI gateway exists.
- Long-running discovery and enrichment jobs would exceed the appropriate scope
  of request-bound Server Actions and should become scheduled/background jobs.
- API observability is limited to console errors and a sweep summary; there is no
  durable run history, trace ID, latency record, or alert-delivery log.
- The health sweep checks the source URL but does not independently track the
  direct application URL or capture content changes.

## 3. Database and data model

### Verified findings

The database is PostgreSQL supplied by Supabase. Drizzle defines two tables:

1. `entries`: program identity, taxonomy, stage, cost, service borough,
   coordinates, actionable application fields, evidence, lifecycle flags, and
   current health state.
2. `context_indicators`: sourced borough-level context values used by the
   comparison view.

Schema changes are versioned in three migrations. RLS allows anonymous reads of
non-hidden/non-retired entries, curator reads/writes through a trusted role
claim, and no hard deletes. Application queries also enforce visibility and
remove `Closed` records from default discovery.

The actionable fields added in `0002_actionable_listing_fields.sql` are:

- `application_status`
- `deadline_type`
- `application_deadline`
- `direct_next_step_url`
- `schedule_summary`
- `delivery_format`
- `compensation_summary`

### Dataset reality

The included development seed contains:

- 10 total listings;
- 10 listings with `application_status = Not confirmed`;
- 0 direct next-step URLs;
- 0 coordinate pairs;
- 4 hybrid, 2 in-person, and 4 unconfirmed delivery formats.

This dataset is suitable for UI development, not public launch, model training,
heatmaps, or recommendation-quality evaluation.

### Gaps and risks

- Latitude and longitude are scalar columns, not a PostGIS geometry/geography
  field. There is no spatial index or distance query.
- Controlled values are application-level text constraints rather than database
  enums or check constraints.
- Provider identity, locations, source pages, application cycles, snapshots,
  change events, and review decisions are flattened into one record.
- Health state stores only the latest result, preventing trend analysis and
  mean-time-to-recovery measurement.
- No embedding column, graph relation table, notification subscription, or
  briefing artifact exists.
- There are no explicit indexes beyond primary keys. This is acceptable for 10
  records but not for larger full-text, status, freshness, or spatial queries.

## 4. API integrations

### Verified integrations

- Supabase Auth and Supabase Postgres.
- OpenStreetMap raster tiles through Leaflet.
- Outbound `HEAD` requests to provider sources for health monitoring.
- Vercel Cron for the weekly sweep.

### Not present

- No NYC Open Data, provider feed, RSS, ATS, or public-sector API connector.
- No geocoder.
- No email, SMS, push, Telegram, or Discord delivery integration.
- No LLM, embedding, reranking, or agent API.
- No analytics or product-event pipeline.

## 5. Mapping and visualization

### Verified findings

- Leaflet 1.9 and React Leaflet 5 render the current map.
- A static borough-boundary GeoJSON file is loaded in the browser.
- Markers are rendered only for verified coordinate pairs.
- Unlocated programs remain in an accessible list.
- Recharts renders borough/category comparisons with a semantic table
  alternative.
- Counts are explicitly framed as catalog coverage, not opportunity supply,
  quality, need, or equity.

### Assessment

Leaflet is sufficient for the current data volume and 2D marker experience.
MapLibre becomes justified when the product has a visual design spec requiring
vector styling, smooth pitch/bearing, building extrusions, native heatmaps, or
GPU layers. deck.gl becomes justified only when the inventory and time-series
volume exceed what MapLibre layers handle comfortably. Three.js is not required
for the core NYC map and should be reserved for a specific custom 3D interaction.

## 6. Data ingestion and verification

### Verified pipeline

```text
Manual research / JSON fixture
  -> shared pure validation
     -> validate all records
        -> atomic insert or explicit atomic replacement

Curator form
  -> role check
     -> same validation contract
        -> create or update entry

Weekly cron
  -> safe public URL guard
     -> HEAD probe with 10-second timeout
        -> retry selected failures
           -> conservative health classification
              -> current health fields + curator review queue
```

Important safeguards include validation before writes, atomic replacement,
bounded concurrency of five, SSRF-oriented public URL checks, two observations
before confirming a 404/410, and preservation of curator hide decisions.

### Missing intelligence pipeline

There is no automated discovery, content extraction, normalization,
deduplication, snapshot comparison, or field-level change approval. The health
worker answers “does the URL respond?” but not “did the deadline, eligibility,
pay, or application status change?”

## 7. AI capabilities

### Verified finding

There are no AI capabilities in the current application. No model provider,
prompt, embedding, vector index, agent loop, evaluation suite, or AI-specific
environment variable appears in the repository.

### Recommended AI boundary

AI should assist curation before it personalizes public results:

1. Extract candidate fields from captured official source text into a strict
   schema.
2. Explain which source passage supports each extracted field.
3. Suggest possible duplicates and changed fields.
4. Require curator approval before publishing or overwriting factual data.
5. Introduce user-facing matching only after the inventory and evaluation set
   are strong enough to measure relevance and harmful omissions.

The model must never decide eligibility, invent missing facts, or publish a
listing autonomously.

## 8. Testing infrastructure

### Verified findings

- Vitest runs in Node with React server rendering for component checks.
- fast-check supplies property-based tests.
- The repository contains 31 test files. The audited baseline passed 283 tests,
  TypeScript checking, ESLint, and a production build.
- Integration suites use the local Supabase Postgres instance and run serially
  to avoid shared-fixture collisions.
- Tests cover validation, query equivalence, hidden/retired/closed exclusion,
  source safety, health classification, concurrency isolation, map counts,
  curator authorization, and actionable listing flows.

### Gaps

- No GitHub Actions or other committed CI workflow.
- No Playwright end-to-end flow.
- No axe automated accessibility gate.
- No Lighthouse performance gate.
- No visual regression, load, contract, prompt, extraction, or recommendation
  evaluation tests.
- Database test isolation depends on serial access to one shared local database.

## 9. Deployment and operations

### Verified findings

- `vercel.json` schedules `/api/health-check` every Monday at 09:00.
- `NEXT_PUBLIC_APP_URL`, Supabase variables, `DATABASE_URL`, and `CRON_SECRET`
  are documented in the example environment file.
- The application is structured for Vercel plus Supabase.

### Unverified or missing

- No committed `docs/deployment.md` exists.
- No staging/production environment inventory is committed.
- No CI/CD workflow, rollback runbook, backup/restore drill, monitoring service,
  error tracker, uptime SLO, or incident process is defined.
- The repository alone cannot verify that production sign-up is disabled, a
  curator is provisioned, the cron secret is configured, or the application is
  currently deployed.

## 10. Kiro specifications and steering

### Verified findings

- `.kiro/specs/opportunity-map/.config.kiro` declares a requirements-first
  feature workflow.
- `requirements.md` contains the proposed V1 PRD for an NYC resident ages
  16–24 seeking paid work or free training.
- `design.md` contains technical acceptance criteria, architecture, data models,
  correctness properties, and testing strategy.
- `tasks.md` contains the original seven-milestone implementation plan and a
  warning that it requires re-baselining.
- No project-level `.kiro/steering` files were found.

### Specification drift

The task checkboxes are not a reliable implementation inventory. Examples:

- Auth middleware is implemented although its container task remains open.
- The health route, classification, concurrency limit, timeout, cron, and tests
  are implemented although Tasks 19 and 20 remain open.
- The curator dashboard includes a health review queue, but retire and stale
  verification workflows remain incomplete.
- The actionable listing fields are implemented, while the README still lists
  them as roadmap work.
- The proposed PRD includes structured age, service area, opportunity type,
  opening dates, duration, and participant cost fields that the current schema
  does not yet implement.

The first documentation action in the next spec should be an evidence-backed
re-baseline of `tasks.md` and the README.

## Architecture risk register

| Risk                                                  | Evidence                                                         | Impact | Priority | Recommended control                                           |
| ----------------------------------------------------- | ---------------------------------------------------------------- | ------ | -------- | ------------------------------------------------------------- |
| Intelligence built on incomplete data                 | All 10 seed statuses unconfirmed; no direct links or coordinates | High   | P0       | Verified release dataset and candidate-review pipeline        |
| Flattened record cannot preserve provenance over time | One entry row stores current facts and current health            | High   | P0       | Source, snapshot, change-event, and review-decision tables    |
| Specification drift                                   | Implemented features remain unchecked or listed as future work   | Medium | P0       | Re-baseline Kiro tasks in every implementation spec           |
| No CI quality gate                                    | No `.github/workflows`                                           | High   | P1       | Typecheck, lint, tests, migration check, axe, and build in CI |
| Map investment before geodata                         | Zero seed coordinates                                            | High   | P1       | Geocoding/service-area policy before renderer migration       |
| AI factual errors                                     | No provenance/evaluation layer exists                            | High   | P1       | Structured outputs, evidence spans, approval, eval fixtures   |
| Current health history is overwritten                 | Only latest status is stored                                     | Medium | P1       | Append-only check events and source snapshots                 |
| Scale-dependent query performance                     | No secondary indexes or PostGIS                                  | Medium | P2       | Query plan thresholds and targeted indexes after schema split |
| Public personalization could erode privacy            | Current product intentionally has no profile                     | Medium | P2       | Local-first preferences and explicit opt-in subscriptions     |

## Recommended target architecture

```text
Source registry
  -> scheduled adapters / manual submissions
     -> immutable fetch run + source snapshot
        -> deterministic parser + optional LLM extraction
           -> normalized candidate
              -> duplicate/change engine
                 -> curator review decision
                    -> published opportunity + application cycle

Published opportunity
  -> Postgres filters + PostGIS service-area queries
     -> Next.js server-rendered directory/detail
     -> MapLibre map + optional deck.gl intelligence layers
     -> transparent match/radar service
     -> opt-in briefing and deadline notifications

Every automated stage
  -> run/event log
  -> evidence link
  -> confidence or uncertainty state
  -> replayable test fixture
```

Keep this architecture modular inside the existing repository until workload or
deployment evidence justifies extracting a worker service. A separate service
is a scaling decision, not a prerequisite for intelligence features.

## Verified strengths to preserve

1. Source and verification evidence in the public interface.
2. Stateless, URL-backed public discovery.
3. No composite opportunity or borough score.
4. Explicit `Not confirmed` states.
5. Shared seed/form validation.
6. RLS plus server-side authorization defense in depth.
7. No hard deletion of public records.
8. Conservative, failure-tolerant source monitoring.
9. Accessible alternatives to maps and charts.
10. Testable pure decision logic with injected side effects.

## Open questions requiring product validation

- Which official source families can legally and reliably support automated
  discovery?
- Will the initial notification channel be email, browser push, SMS, or an
  exported calendar?
- Should preferences remain browser-local, or will users explicitly opt into an
  account for cross-device alerts?
- What minimum data coverage makes a geographic heatmap honest and useful?
- Which matching explanation is most understandable to 16–24-year-old users?
- Who owns the curator SLA and weekly review workload after launch?
