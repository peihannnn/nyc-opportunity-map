# NYC Opportunity Map

[![CI](https://github.com/peihannnn/nyc-opportunity-map/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/peihannnn/nyc-opportunity-map/actions/workflows/ci.yml)

**Verified, change-aware listings of entry-level and student jobs with New
York City government agencies, built from the city's official open data, for
young adults starting their careers.**

NYC Opportunity Map explores one question: _how do you turn messy official sources
into listings a young person can trust, without publishing a fact nobody
checked?_

**Why this problem.** Information about jobs for young New Yorkers is scattered
across agency pages, provider sites, and school handouts, and copies of it go
stale. The clearest public evidence comes from the city's Summer Youth
Employment Program: demand far exceeds supply, and in 2026 three secondary
pages still showed a deadline two weeks earlier than the official one (see
[`docs/research/PROBLEM_EVIDENCE.md`](docs/research/PROBLEM_EVIDENCE.md)).
That research motivates the trust model. **The site itself does not list SYEP:**
it publishes NYC government entry-level and student postings, which are what the
pipeline currently ingests and can verify.

> **Status:** portfolio project, not a production service. The sections below
> separate what is built from what is planned.

## How it works

```text
Official source (NYC Open Data, DYCD pages, ...)
  └─ capture: immutable, hashed snapshot of exactly what the source said
       └─ normalize: source-specific adapter -> common candidate record
            └─ diff: deterministic, material-change detection vs. last snapshot
                 └─ curator review: approve / reject, nothing auto-publishes
                      └─ public listing + "what changed" Pulse feed
                           └─ weekly source-health sweep (links, 404/410, timeouts)
```

Design rules that shape every stage:

- **Evidence is part of the interface.** Each listing links to its official
  source and shows when it was last verified.
- **Unknown stays unknown.** Missing deadline, pay, or age shows `Not confirmed`
  rather than a guess.
- **A human approves factual changes.** Automation proposes; a curator publishes.
- **No visitor profiling.** Search and filters live in the URL. No accounts, and
  no questions about income, immigration status, or other sensitive attributes.
- **No invented geography.** Only verified coordinates become map markers; the
  rest stay in an accessible list.

## What is built

- Ingestion of two NYC Open Data sources: Jobs NYC Postings (entry-level/student,
  external) and the SBS Courses / Training Provider Listing, plus fixture-driven
  adapters for DYCD SYEP pages (`lib/intelligence/`).
- Immutable snapshots, deterministic diffing, and a curator review queue
  (`/admin/intelligence`). Approving a Jobs NYC candidate publishes it to the
  public directory through a deterministic mapper (`lib/intelligence/map-to-entry.ts`)
  that fills a field only from source text, uses `Not confirmed` otherwise, and
  refuses a candidate whose required fields (for example the borough) cannot be
  supported. When a posting's location names no borough, the curator chooses
  it on the review page and the listing records that a curator made that
  choice. When a posting expires or leaves the source, the curator closes it and
  the listing leaves the public directory. Run `npm run map:report` for current
  numbers: on the data ingested 2026-12-04, 48 of 188 job candidates were
  publishable as-is, 137 more once a curator picks the borough, and 3 had
  expired.
- Structured official fields are preferred over the LLM. NYC residency comes
  from the dataset's own `residency_requirement` field, shown word for word and
  summarized as Yes/No by a published rule only when the wording is clear (139
  yes, 51 no, 3 left unsummarized across 193 postings). The LLM is used only for
  facts that exist only in free text (education, minimum age, documents).
- Public directory with URL-backed filters, listing detail pages, an accessible
  map, and an Opportunity Pulse feed of approved changes.
- Weekly source-health worker: five concurrent, timeout-bounded probes. Only two
  consecutive 404/410 responses can hide an entry; blocks, rate limits, and
  timeouts never do.
- Postgres row-level security for public vs. curator access, Supabase auth for
  curators, versioned migrations, and a migration smoke test.
- Unit, property-based (fast-check), and database integration tests, run in CI.

## What is not built yet

- **Publishing training listings.** The SBS source is mostly paid courses
  (costs of $500 to $15,000 in the ingested data), and the product lists only
  free training, so those candidates are deliberately not publishable. A real
  free-training source, or a Low-Cost category, is a decision still to be made.
- **A measured extraction result.** LLM extraction with evidence-quote
  validation (`lib/intelligence/extract.ts`) and an eval harness
  (`scripts/eval/`, `evals/LABELING_GUIDE.md`, and a local labeling page via
  `npm run eval:label`) exist and are unit-tested with a mock model. The 15
  Jobs NYC eval cases are sampled but not yet hand-labeled, and the
  extractor has not been scored against the real API, so **this repo makes no
  accuracy claims yet.**
- **A public deployment.** `vercel.json` is present, but no live demo is
  published.
- Curator retire and scheduled re-verification workflows, and automated
  accessibility gates.

## Technical stack

Next.js 15 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS ·
PostgreSQL + Supabase (auth, RLS) · Drizzle ORM · Leaflet · Vitest + fast-check ·
GitHub Actions.

## Run it locally

Prerequisites: Node.js 20+, Docker Desktop, Supabase CLI.

```bash
npm install
cp .env.local.example .env.local
npx supabase start
npm run db:seed:dev   # development seed data (hand-written, for local use only)
npm run dev
```

Open <http://localhost:3000>. See [`docs/local-dev.md`](docs/local-dev.md) for
environment details and [`docs/admin-auth.md`](docs/admin-auth.md) for curator
sign-in.

The seed file is hand-written development data. The ingestion script
(`scripts/ingest-open-data.ts`) is the path for real source data.

## Quality checks

```bash
npm run format:check
npm run typecheck
npm run lint
npm test                    # unit + property tests
npm run db:migration:smoke  # needs local Supabase running
npm run test:db             # RLS + seed integration tests, needs local Supabase
npm run build
```

CI runs the same gates on an isolated local Supabase stack and never touches a
hosted database. `db:migration:smoke` refuses any non-local database host.

Troubleshooting: `ECONNREFUSED 127.0.0.1:54322` means the local Supabase stack
is not running (start Docker, then `npx supabase start`). Port conflicts:
`npx supabase stop --no-backup`, then start again.

## Repository layout

```text
app/          Next.js routes, server actions, API
components/   Public, map, admin, and Pulse UI
lib/          Domain logic: entries, intelligence pipeline, health check, auth
scripts/      Seed, open-data ingestion, migration smoke test
supabase/     Local config and database migrations
data/         Development seed and HTML fixtures
docs/         Research, case study outline, local-dev notes
docs/archive/ Superseded plans from earlier scopes (history only)
.kiro/specs/  Original requirements/design/tasks (some describe the earlier, broader scope)
```

## Research and decisions

- [`docs/research/SOURCE_INVENTORY.md`](docs/research/SOURCE_INVENTORY.md):
  sources inspected, formats, access terms, and field coverage.
- [`docs/research/PROBLEM_EVIDENCE.md`](docs/research/PROBLEM_EVIDENCE.md): public
  evidence that finding these programs is hard.
- [`docs/COMPETITIVE_ANALYSIS.md`](docs/COMPETITIVE_ANALYSIS.md): existing tools
  and the gap.
- [`docs/CASE_STUDY_OUTLINE.md`](docs/CASE_STUDY_OUTLINE.md): outline of the
  write-up; sections needing results are marked `TBD`.

The project began as a broader multi-city atlas and was deliberately cut to one
city and one audience. The earlier state is preserved in git history and under
`docs/archive/`.

## Data and privacy notes

Source content belongs to its publishers. Listings link back to the official
page and are not a substitute for it. Access terms per source are recorded in the
source inventory. This project does not claim that catalog counts measure
actual opportunity or need.

## License

[MIT](LICENSE)
