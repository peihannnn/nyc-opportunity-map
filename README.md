# Opportunity Map

Opportunity Map is a privacy-first discovery platform for credible learning,
career-readiness, mentorship, community, and financial-aid programs across New
York City.

The project explores a deceptively difficult product problem: how can a public
directory help people find relevant opportunities without collecting sensitive
personal data, overstating incomplete geographic coverage, or hiding where its
information came from?

## Product thesis

Opportunity information is fragmented across government sites, nonprofits,
libraries, campuses, and program providers. People often need to know which
organization to search before they can find a useful program.

Opportunity Map creates one exploration layer with three principles:

- **Evidence is part of the interface.** Every listing includes its source and
  verification date.
- **Relevance does not require profiling.** Search and filters are stateless,
  URL-backed, and require no visitor account.
- **Incomplete data must look incomplete.** Counts are not rankings, and
  programs are never placed on the map using invented coordinates.

## The experience

- Searchable opportunity directory
- Filters for borough, category, life stage, and cost
- Detailed program pages with eligibility notes and source records
- NYC map with verified markers and an accessible list fallback
- Borough-by-category comparison with explicit coverage limitations
- Data-source and methodology documentation
- Authenticated curator create/edit workflow
- Verification and stale-data thresholds
- Weekly source-health monitoring with a curator review queue

The public product story is available at `/product` and explains the product
decisions, tradeoffs, architecture, measurement plan, and roadmap.

## Product decisions and tradeoffs

| Decision                                 | Why                                                              | Tradeoff                                                            |
| ---------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------- |
| No composite opportunity score           | Catalog coverage cannot support a defensible ranking of boroughs | The comparison view is less reductive but requires more explanation |
| No public user accounts                  | Visitors can explore without disclosing personal information     | Saved preferences and cross-device personalization are deferred     |
| Only verified coordinates become markers | A borough centroid would create false geographic precision       | Some programs appear only in the accessible text alternative        |
| Hidden and retired lifecycle states      | Records can leave public results without erasing history         | Curation requires an explicit operating workflow                    |
| Shared seed and admin validation         | Imported and curator-created records follow the same rules       | The schema is intentionally constrained in V1                       |

## Architecture

```text
Explorer
  └─ URL search and filters
       └─ Next.js server components / public API
            └─ protected query layer
                 └─ PostgreSQL + row-level security
                      ├─ Directory
                      ├─ Map + accessible list
                      └─ Borough comparison

Curator
  └─ Supabase authentication
       └─ validated server actions
            └─ create / edit / retire entries

Reliability worker
  └─ authenticated weekly sweep
       └─ five concurrent, timeout-bounded source probes
            └─ conservative status classification + review queue
```

Public views are read-only. Curator writes pass through authentication,
server-side validation, and database authorization. The health-check design
uses a separate server-only boundary and never exposes privileged credentials
to the browser.

The reliability worker borrows the operational pattern—not code—from tools
such as Crucix and uptime monitors: independent checks run concurrently, one
failure cannot abort the batch, and uncertain results remain visible for human
review. Only two consecutive 404/410 responses can automatically hide an
entry. Blocks, rate limits, timeouts, and server errors never do.

## Technical foundation

- Next.js 15 App Router and React 19
- TypeScript in strict mode
- Tailwind CSS
- PostgreSQL and Supabase
- Drizzle ORM and versioned migrations
- Leaflet / React Leaflet with OpenStreetMap tiles
- Recharts with a semantic-table alternative
- Vitest and fast-check property-based tests
- Row-level security for public and curator access boundaries

## Data integrity model

Every program record includes:

- Program and organization details
- Category, stage, cost, and service area
- Optional tags and verified coordinates
- Eligibility notes retained as source-grounded text
- Direct program and source URLs
- Last verification timestamp
- Hidden, retired, and source-health lifecycle fields

The seed pipeline validates the complete dataset before opening a transaction.
Default seeding refuses to overwrite a non-empty database. Explicit replacement
uses one atomic delete-and-insert transaction so partial datasets cannot be
published.

## Local development

### Prerequisites

- Node.js 20+
- Docker Desktop
- Supabase CLI

### Setup

```bash
npm install
cp .env.local.example .env.local
supabase start
npm run db:seed:dev
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

See [`docs/local-dev.md`](docs/local-dev.md) for environment details and local
service URLs.

## Quality checks

```bash
npm run format:check
npm run typecheck
npm run lint
npm test
npm run build
```

### CI architecture

GitHub Actions runs one required quality-gate job for pull requests and pushes
to `main`. It uses Node.js 20 and `npm ci` with the committed lockfile, then runs
formatting, TypeScript, ESLint, an isolated local Supabase stack, migration
safety, all Vitest unit/property/database integration tests, and the production
build. The workflow always stops its disposable Supabase stack and never
connects to a hosted or production database.

CI status is not inferred from local results. A remote run is considered passing
only after GitHub Actions reports a completed successful run.

### Database validation

Start the local stack before database checks:

```bash
npx supabase start
npm run db:migration:smoke
npm run test:db
```

`db:migration:smoke` refuses any database host other than `localhost`,
`127.0.0.1`, or `::1`. It creates two temporary databases, applies all committed
migrations in order to one, simulates an upgrade with an existing sentinel row
in the other, verifies RLS metadata and record preservation, and drops both
databases. It does not modify the normal local `postgres` database.

`test:db` uses the real local PostgreSQL `anon` and `authenticated` roles. It
does not use a service-role bypass as evidence for RLS. Existing seed integration
tests temporarily control the local `entries` table and restore the canonical
development seed when finished; do not point them at a shared database.

### Troubleshooting quality checks

- `connect ECONNREFUSED 127.0.0.1:54322`: start Docker and run
  `npx supabase start`.
- `Migration smoke tests refuse non-local DATABASE_URL hosts`: replace the
  environment value with the local URL shown by `npx supabase status`; never
  bypass this guard.
- Supabase port conflicts: run `npx supabase stop --no-backup`, confirm the ports
  in `supabase/config.jsonc` are free, and start again.
- A formatting failure should be fixed with `npm run format`; generated Drizzle
  migration metadata is excluded from formatting.
- A local pass does not establish remote CI status. Inspect the actual Actions
  run after the workflow is pushed in a later, explicitly authorized step.

## Current product status

Implemented:

- Public directory, details, map, and comparison views
- Transparent data methodology and freshness messaging
- Authentication foundation and curator create/edit forms
- Actionable status, deadline, next-step, schedule, format, and compensation
  fields with explicit `Not confirmed` states
- Unit and property-based coverage for core data rules
- Automated weekly source-health classification and curator review metrics

Not yet implemented or launch-ready:

- Immutable source snapshots, content-change detection, candidate approval, and
  approved public change events
- Curator close, retire, and full reverification workflow
- Full manually verified 40-listing actionable release inventory
- Decision-oriented age, opportunity-type, service-area, format, and status filters
- Continuous integration and migration/auth/RLS regression gates
- Automated accessibility and Lighthouse performance gates
- Production deployment documentation

## Roadmap

Development now runs as two coordinated tracks:

- **Data and Intelligence:** official source registry, immutable captures,
  normalized candidates, deterministic material-change detection, curator
  approval, verified inventory, transparent matching, and later AI assistance.
- **Visual Experience:** an NYC visual system, approved Opportunity Pulse,
  decision-oriented cards, an accessible MapLibre proof of concept, and later a
  privacy-safe personal radar.

Both tracks begin behind an earlier CI quality gate. See
[`docs/PRODUCT_ROADMAP_V2.md`](docs/PRODUCT_ROADMAP_V2.md),
[`docs/PRODUCT_MILESTONES.md`](docs/PRODUCT_MILESTONES.md), and
[`docs/VISUAL_DIRECTION.md`](docs/VISUAL_DIRECTION.md).

## Privacy and responsible framing

The public product does not ask visitors for immigration status, income, race,
ethnicity, Social Security numbers, or other sensitive eligibility data. It
does not set advertising trackers or claim that catalog counts measure actual
opportunity, neighborhood quality, or need.

## Repository structure

```text
app/                 Next.js routes and server actions
components/          Public, map, comparison, admin, and site UI
data/                Validated development seed dataset
docs/                Local development and auth documentation
lib/                 Query, validation, authorization, and domain logic
public/              Static assets and NYC borough boundaries
scripts/             Safe seed pipeline
supabase/             Local configuration and database migrations
.kiro/specs/         Product requirements, design, and implementation plan
```

## Source and methodology

Program information originates from official provider or public-sector pages.
See the in-product Data Sources and Limitations page for the selection method,
freshness policy, and known coverage gaps.

See [`docs/open-source-inspiration.md`](docs/open-source-inspiration.md) for the
external patterns considered, license-aware adaptation choices, and next
opportunities.
