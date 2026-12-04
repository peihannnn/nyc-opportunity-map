# Design Document: Opportunity Map

## Overview

Opportunity Map is a public web application for NYC residents ages 16–24 who
are seeking paid work or free career training. The launch-critical V1 experience
helps that user find credible options, compare practical requirements, and reach
an official application or enrollment step. The V1 geography covers the five
NYC boroughs only.

### 2026-11-30 architecture overlay

The implemented architecture remains Next.js, React, TypeScript, Tailwind,
Supabase PostgreSQL, Drizzle, existing auth/RLS, and existing public routes.
MERN, MongoDB, Svelte/SvelteKit, and Three.js are explicitly out of scope.

Two coordinated specs extend this design without replacing it:

- `../opportunity-intelligence-data-foundation/design.md` defines the minimal
  official source -> immutable snapshot -> candidate -> deterministic diff ->
  curator decision -> Entry/event publication path.
- `../opportunity-pulse-visual-experience/design.md` defines the approved-event
  Pulse and a measured MapLibre proof of concept with list parity.

Current Entry/actionable fields are a partial implementation of this document's
V1 contract. Existing URL health checks measure reachability only; they do not
provide source-content evidence. MapLibre adoption is conditional, and Leaflet
remains the production map until the proof-of-concept gates pass.

The application has two distinct user surfaces:
- **Public site** — a browsable, searchable directory with a Map View and Comparison View, accessible to anyone with no account required.
- **Admin Interface** — a password-protected tool for a single Curator to manage Directory Entries.

### Technology Stack

| Concern | Choice | Rationale |
|---|---|---|
| Framework | Next.js 15 (App Router) | Server Components for fast initial HTML; file-based routing; built-in cron support via `vercel.json`; strong ecosystem for accessibility and performance tooling |
| Language | TypeScript | Type safety across the data model and API boundary is critical for a schema that must migrate cleanly to a hosted DB |
| Styling | Tailwind CSS | Utility-first makes responsive breakpoints and color-contrast enforcement straightforward; no runtime overhead |
| Map | react-leaflet + OpenStreetMap tiles | Open-source, no API key required, GeoJSON support for borough polygons, works with SSR via dynamic import |
| ORM / DB | Drizzle ORM + Supabase Postgres | Supabase provides a hosted Postgres instance reachable from Vercel Functions; Drizzle's schema-first approach produces SQL migration files that are dialect-agnostic and checked into source control |
| Scheduled jobs | Vercel Cron (via `vercel.json`) | Weekly HTTP GET to an internal route handler; no additional infrastructure |
| Testing | Vitest + fast-check (property tests) + Testing Library (UI) | fast-check is the leading JS property-based testing library |
| Deployment | Vercel | Matches the cron strategy; edge CDN for LCP requirements |

### Key Design Decisions

**Supabase Postgres from V1.** Vercel Functions run in read-only ephemeral containers; SQLite files are not durable across deployments. Supabase provides a hosted Postgres instance reachable from Vercel Functions via a connection string, with RLS enforced at the database level. Drizzle ORM with the `postgres-js` driver connects to Supabase Postgres directly.

**Supabase Auth for the single-curator admin.** Rather than a custom session table and signed cookie, V1 uses Supabase Auth's email+password flow with `@supabase/ssr` for server-side session validation in Next.js middleware. This eliminates the AdminSession table and in-memory rate limiting, and means the Curator's credential is managed in the Supabase dashboard without touching application code.

**Stateless filtering via URL query parameters.** All filtering is done by passing query params to Server Components. This satisfies Requirement 5.3 (no server-side personal data retention), enables deep-linking and browser back-button behavior, and keeps the directory SEO-friendly.

**Admin interface as a Next.js route group.** The `/admin` route group uses Next.js middleware to enforce session authentication. This keeps the admin code in the same codebase without coupling it to the public site's rendering logic.

**Health checks as a cron-triggered API route.** A `GET /api/health-check` route is called weekly by Vercel Cron. It processes entries in batches, applies the nuanced status logic (hide only on 404/410 after retry; queue-only for all other failures), and writes results to the database. This requires no external service.

---

## V1 Product Contract — Engineering Acceptance Criteria

This section is the engineering counterpart to the rewritten V1 PRD in
`requirements.md`. It is authoritative for the next implementation phase. The
existing architecture below documents the current application; where it
conflicts with this section, this section describes the required V1 change.

No application code was changed as part of the PRD rewrite. The task plan must
be re-baselined against this contract before implementation begins.

### Primary flow contract

The launch-critical public flow is:

```text
Choose paid work or free training
  -> search/filter actionable listings
    -> scan decision facts
      -> open a listing
        -> compare practical requirements
          -> open the official application/enrollment URL
```

- The landing page SHALL make paid work and free career training the two primary
  starting choices.
- The Directory SHALL accept URL-backed filters for opportunity type, age,
  service area, delivery format, and application status. Filtering SHALL remain
  read-only and SHALL NOT create a user profile or server-side preference record.
- Directory cards SHALL render opportunity type, application status,
  compensation or free-cost state, age range, location/delivery, deadline state,
  and verification date.
- Detail pages SHALL render every required V1 listing field and a primary
  external action bound to `direct_next_step_url` when one is published.
- Closed listings SHALL be excluded from default public results. Curators SHALL
  retain access to them for review/history.
- Empty states SHALL identify active constraints and provide a one-action reset
  or broadening path.
- Map and Comparison routes MAY remain available, but SHALL NOT be required for
  completing or testing the primary flow and SHALL NOT be positioned above the
  primary directory action.

### Required listing schema

The current `Entry` table does not contain enough structured data for the V1
decision. A migration SHALL add or replace fields so the public contract can be
represented without parsing description text or tags.

```text
EntryV1 {
  id                        uuid primary key
  opportunity_name          text not null
  provider_name             text not null
  opportunity_type          text not null
                              -- paid_work | free_career_training
  opportunity_subtype       text not null
  short_description         text not null
  application_status        text not null
                              -- Open | Rolling | Upcoming | Closed | Not confirmed
  applications_open_at      timestamptz nullable
  age_min                   integer nullable
  age_max                   integer nullable
  age_eligibility_text      text not null
  eligibility_summary       text not null
  service_areas             text[] not null
                              -- one or more NYC boroughs or citywide
  delivery_format           text not null
                              -- In person | Hybrid | Remote | Not confirmed
  neighborhood              text nullable
  street_address            text nullable
  schedule_summary          text not null
  start_timing              text not null
  duration_summary          text not null
  compensation_summary      text not null
  participant_cost_cents    integer nullable
  deadline_type             text not null
                              -- Fixed date | Rolling | Not confirmed
  application_deadline      timestamptz nullable
  application_instructions  text not null
  direct_next_step_url      text nullable
  program_url               text not null
  source_org_name           text not null
  source_url                text not null
  last_verified_at          timestamptz not null
  hidden                    boolean not null default false
  retired                   boolean not null default false
  health_check_status       text nullable
  health_check_code         integer nullable
  health_last_ok_at         timestamptz nullable
  created_at                timestamptz not null
  updated_at                timestamptz not null
}
```

Optional structured fields MAY include industry, credential, language
availability, accessibility contact, transit guidance, latitude, longitude, and
tags.

### Cross-field validation invariants

- `age_min` and `age_max`, when both present, SHALL satisfy
  `0 <= age_min <= age_max`, and the provider-published range SHALL intersect the
  V1 audience range of 16–24. A listing serving a wider range MAY include bounds
  outside 16–24 but SHALL be discoverable only when the selected user age
  matches.
- `service_areas` SHALL contain at least one valid NYC borough or the single
  `citywide` value.
- A `paid_work` record SHALL have a non-empty `compensation_summary`. When the
  provider confirms the role is paid but publishes no amount, the stored value
  SHALL explicitly say “Paid—amount not published.”
- A `free_career_training` record SHALL have `participant_cost_cents = 0` and
  SHALL NOT be published when mandatory tuition or participation fees exist.
- `deadline_type = Fixed date` SHALL require `application_deadline`.
  `deadline_type = Rolling` or `Not confirmed` SHALL require
  `application_deadline = null`.
- `application_status = Open` or `Rolling` SHOULD have a
  `direct_next_step_url`. If the provider publishes no direct URL,
  `application_instructions` SHALL explain the official contact or enrollment
  step and the UI SHALL label the missing direct link as “Not confirmed.”
- `application_status = upcoming` SHALL require `applications_open_at`, and the
  timestamp SHALL be in the future. Other statuses SHALL set this field to null.
- All public URLs SHALL pass WHATWG URL parsing and permit only `http:` or
  `https:` protocols.
- All required human-readable fields SHALL reject empty or whitespace-only
  values. Allowed unknowns SHALL be stored explicitly as approved phrases, not
  represented by silent omission.
- Seed import and curator form submission SHALL use the same validation module.
  An invalid record SHALL produce field-level errors and zero database writes.

### Query and presentation behavior

- Public queries SHALL always exclude `hidden = true` and `retired = true`.
- Default Directory queries SHALL also exclude `application_status = closed`.
- Age filtering SHALL include a listing when the selected age falls within its
  structured bounds. It SHALL NOT infer eligibility from description text.
- Multiple active filters SHALL combine with logical AND; multi-valued service
  areas SHALL match when any listed area equals the selected borough.
- Search SHALL match opportunity name, provider, description, subtype,
  eligibility summary, industry, and tags case-insensitively.
- Sorting SHALL place open and rolling listings before upcoming listings, then
  fixed deadlines soonest first, without creating an opaque relevance score.
- Missing allowed data SHALL be rendered as “Not published by provider,”
  “Varies,” or the approved field-specific phrase and SHALL remain visible in
  cards/details where it affects a decision.
- The apply/enroll action SHALL open the exact stored `direct_next_step_url`; it
  SHALL not silently substitute a generic provider homepage.

### Listing lifecycle and freshness

- Open and rolling listings SHALL be manually re-verified at least every 30
  days. Upcoming listings SHALL be rechecked when their opening date is reached.
- Closed listings SHALL leave default public results immediately but remain in
  the curator system. Retiring a record SHALL never delete it.
- The weekly source-health job SHALL continue to use a maximum concurrency of
  five and a 10-second timeout per outbound request.
- Only two consecutive `404`/`410` results may automatically set
  `confirmed_broken` and hide a listing. `403`, `429`, timeout, connection, and
  `5xx` results SHALL remain visible and enter human review.
- Program/source URLs and direct application URLs SHALL each have an observable
  health state. A broken apply URL is launch-blocking even when the program page
  remains healthy.
- Automated health checks SHALL NOT change the content verification timestamp.
- A curator's manual hide decision SHALL NOT be undone by a successful automated
  check.

### Privacy and security acceptance

- Public use SHALL require no account.
- Selected age and filters SHALL live only in URL/query state and request logs;
  the application SHALL NOT persist them as a user profile.
- The public interface SHALL NOT request immigration status, income, race,
  ethnicity, disability, Social Security number, or resume data.
- Admin routes SHALL require a server-validated curator session. All writes SHALL
  recheck curator authorization and validate inputs server-side.
- Public database paths SHALL permit no insert, update, or delete operation.
- Cron access SHALL require `Authorization: Bearer <CRON_SECRET>` with a
  server-only secret.

### Accessibility and responsive acceptance

- Launch-critical public pages SHALL conform to WCAG 2.2 Level AA.
- The complete flow SHALL work at viewport widths from 320px through 1440px.
- All controls and external actions SHALL be keyboard operable with a visible
  focus indicator and minimum 44-by-44 CSS-pixel touch target where applicable.
- Status, type, compensation, deadline, validation, and error meaning SHALL not
  rely on color alone.
- Form errors SHALL be associated with their fields and announced through an
  appropriate live region.
- Automated axe checks SHALL report zero critical or serious violations on the
  landing, Directory, detail, and admin form pages. A manual keyboard walkthrough
  SHALL pass before release.

### Performance and reliability acceptance

- On a simulated mid-range mobile device over 4G, the landing, Directory, and
  detail pages SHALL achieve LCP <= 2.5 seconds and CLS <= 0.1 at the 75th
  percentile in launch testing.
- Directory filtering SHALL update usable results within two seconds under
  normal launch load.
- External application navigation SHALL remain a normal link so it works without
  client JavaScript.
- Database or API failures SHALL render a plain-language recovery state without
  exposing stack traces.

### Launch data checks

An automated release check SHALL fail when any PRD inventory criterion is not
met. At minimum it SHALL verify:

- total published actionable listings >= 40;
- paid-work count >= 15 and free-training count >= 15;
- each borough is included in the service area of >= 8 published listings when
  citywide/remote eligibility is counted;
- every listing is open, rolling, or upcoming within 60 days;
- all required fields and cross-field invariants pass;
- `last_verified_at` is within 30 days of the release date;
- no published record has a confirmed-broken program, source, or application
  URL.

### Current implementation delta

The current app already provides useful foundations: stateless URL filters,
source records, curator forms, hidden/retired states, freshness messaging,
weekly health checks, accessible list alternatives, and mobile layouts.

The following are required before this PRD can launch:

1. Replace the five broad categories with the two V1 opportunity types and
   useful subtypes.
2. Separate compensation from participant cost; the current `Paid` cost label is
   ambiguous and MUST NOT be reused for paid employment.
3. Add application status, age bounds, service areas, delivery format, schedule,
   opening date, start timing, duration, deadline model, application instructions,
   and direct apply URL.
4. Redesign cards/details around decision facts and the official action.
5. Add filtering for the V1 decision fields and default exclusion of closed
   listings.
6. Update seed/admin validation, migrations, curator workflows, and release data
   checks.
7. Extend health monitoring to the direct application URL.
8. Reposition maps/comparison as secondary, non-launch-critical surfaces.

The existing numbered tasks and legacy requirement citations below describe the
current implementation baseline. They should not be treated as the new V1
priority order until `tasks.md` is re-baselined.

---

## Architecture

```mermaid
graph TD
    subgraph Public ["Public Site (Next.js App Router)"]
        DIR["/directory — Directory page\nServer Component + filter params"]
        ENTRY["/directory/[id] — Entry detail\nServer Component"]
        MAP["/map — Map View\nClient Component (react-leaflet)"]
        COMP["/comparison — Comparison View\nServer Component + Chart"]
        SOURCES["/data-sources — Sources & Limitations\nStatic Server Component"]
    end

    subgraph Admin ["Admin Interface (/admin)"]
        LOGIN["/admin/login — Auth page"]
        QUEUE["/admin — Queue & dashboard"]
        EDIT["/admin/entries/[id] — Edit Entry"]
        NEW["/admin/entries/new — New Entry"]
    end

    subgraph API ["API Routes"]
        HC["/api/health-check — Weekly cron endpoint"]
        SEARCH["/api/entries — Search/filter (JSON)"]
    end

    subgraph Data ["Data Layer"]
        DB[(Supabase Postgres\n(Drizzle ORM + postgres-js))]
        SEED[Seed Dataset\nJSON file]
    end

    subgraph External ["External"]
        OSM[OpenStreetMap Tiles]
        CRON[Vercel Cron Scheduler]
    end

    DIR --> SEARCH
    ENTRY --> DB
    MAP --> DB
    MAP --> OSM
    COMP --> DB
    QUEUE --> DB
    EDIT --> DB
    NEW --> DB
    HC --> DB
    CRON -- "GET /api/health-check weekly" --> HC
    SEED -- "drizzle seed script at launch" --> DB
```

### Request Flow: Directory Search

```mermaid
sequenceDiagram
    participant Browser
    participant NextServer as Next.js Server
    participant DB

    Browser->>NextServer: GET /directory?q=mentorship&borough=Brooklyn&stage=college
    NextServer->>DB: SELECT entries WHERE ... (Drizzle query)
    DB-->>NextServer: Matching Entry rows
    NextServer-->>Browser: Pre-rendered HTML with results
    Browser->>Browser: Filter UI updates URL params via useRouter (no full reload for subsequent changes)
```

### Request Flow: Health Check

```mermaid
sequenceDiagram
    participant Cron as Vercel Cron
    participant HC as /api/health-check
    participant DB as Supabase Postgres
    participant External as Entry Source URL

    Cron->>HC: GET /api/health-check (Authorization: Bearer CRON_SECRET)
    HC->>DB: SELECT published entries (service_role key)
    Note over HC,External: Max 5 concurrent outbound requests (p-limit);<br/>10s timeout per request;<br/>User-Agent: OpportunityMap-HealthCheck/1.0 (+${process.env.NEXT_PUBLIC_APP_URL})
    loop For each entry (concurrency ≤ 5)
        HC->>External: HEAD request
        External-->>HC: HTTP status
        alt 404 or 410
            HC->>External: HEAD retry
            External-->>HC: 404/410 again
            HC->>DB: status = "confirmed_broken", hidden = true (service_role key)
        else 403
            HC->>DB: status = "indeterminate_blocked", hidden unchanged (service_role key)
        else 429
            HC->>DB: status = "indeterminate_rate_limited", hidden unchanged (service_role key)
        else 5xx
            HC->>External: HEAD retry
            HC->>DB: status = "transient_server_error", hidden unchanged (service_role key)
        else timeout/connection failure
            HC->>External: retry once
            HC->>DB: status = "transient_failure", hidden unchanged (service_role key)
        else 2xx
            HC->>DB: status = "ok", last_ok_at = now(), last_ok_code = status (service_role key)
        end
    end
    HC-->>Cron: 200 OK with summary JSON
```

---

## Components and Interfaces

### Public Pages

#### Directory Page (`/directory`)

Accepts URL query parameters: `q` (text search), `borough`, `category`, `stage`, `cost`. All filtering is performed server-side by the Next.js Server Component, which passes params directly to the Drizzle query. The `q` text search matches against the concrete `program_name`, `description`, and `tags` columns (case-insensitive; the `tags` column is a Postgres `text[]` array). The filter UI is a Client Component that pushes updated params to the URL via `useRouter` without a full page reload.

Displays:
- Filter bar (Borough, Category, Stage, Cost)
- Search input
- Entry cards (name, organization, category badge, borough, cost)
- Empty state with filter-broadening suggestion (Requirement 1.6)
- "Data last updated" timestamp (Requirement 9.5)

#### Entry Detail Page (`/directory/[id]`)

Statically generated at build time for the seed dataset; ISR (Incremental Static Regeneration) with a 24-hour revalidation for curator-added entries.

Displays:
- Full Entry fields per Requirement 1.5
- Source Record (organization name, URL, verification date)
- Stale-data warning banner if `last_verified_at` is >= 180 days ago (Requirement 4.4)
- Eligibility notes verbatim from source (Requirement 1.7)

#### Map View (`/map`)

A Client Component using react-leaflet with OpenStreetMap tiles. Loaded via `next/dynamic` with `ssr: false` to avoid SSR hydration issues with Leaflet.

Displays:
- Borough polygon layer (GeoJSON) drawn with a single neutral style for every borough (no count-based choropleth shading, so the map implies no density, ranking, or composite score). The currently selected borough is highlighted with a heavier, dashed outline — a selection affordance, not a value encoding.
- Entry markers plotted ONLY from verified stored `latitude`/`longitude`. The App never fabricates, geocodes, or borough-approximates a coordinate.
- Disclaimer: "Fewer mapped resources does not indicate fewer actual opportunities" (Requirement 2.3) — always visible, not hidden behind a toggle
- Accessible list alternative for Entries without verified coordinates: they are listed (with borough/service-area as text and a link to the detail page), never placed at a borough centroid or any approximated point (Requirement 2.1, 2.6)
- Summary card popup on marker click or keyboard activation, with link to Entry detail (Requirement 2.4)

Borough selection (Requirement 2.2): selecting a borough — by clicking its polygon or by a keyboard-operable borough control — highlights that borough and filters the markers, the accessible list, and the counts to it. The selection is stored in the URL `borough` filter, so it stays in sync with the Directory and Comparison views, and a reset control clears it. Selection is a highlight/filter only and never creates an approximate location point.

Accessibility: each map marker has an `aria-label` and a keyboard-operable popup; the map region has an `aria-describedby` pointing to the disclaimer; borough selection is operable via real `<button>` controls (not only by clicking an SVG path); a keyboard-accessible table of Entry counts by borough is provided as an alternative to the visual map (WCAG 1.1.1, 1.3.1).

#### Comparison View (`/comparison`)

A Server Component rendering a table and bar chart (using a lightweight charting library — Recharts) showing Entry counts by Borough × Category.

Displays:
- Entry count table, Borough × Category (Requirement 3.1)
- Context Indicator (e.g., youth population estimate) with source name, URL, and update date (Requirements 3.2–3.3)
- Context Indicator omitted if not available for all five boroughs (Requirement 3.4)
- Plain-language explanation of what the view shows and what it cannot prove (Requirement 3.6)
- No composite index (Requirement 3.5)

#### Data Sources and Limitations Page (`/data-sources`)

Fully static Server Component. Lists:
- All primary data sources (URL, organization, date)
- Entry selection and verification methodology
- Known coverage gaps
- 180-day freshness policy in plain language (Requirement 9.3)

### Admin Pages

#### Login (`/admin/login`)

Login is handled by Supabase Auth's email+password flow. The Next.js admin route group uses the `@supabase/ssr` package to read the Supabase session cookie server-side in middleware, redirecting unauthenticated requests to `/admin/login`. The single Curator's account is created once in the Supabase Auth dashboard; no sign-up flow is exposed in the app.

#### Dashboard / Queue (`/admin`)

Displays:
- Entries with `last_verified_at` ≤ 150 days old (approaching stale — Requirement 6.5)
- Entries in the Health Check review queue (all non-"ok" statuses) with status code and last successful check timestamp (Requirement 11.9)
- Entry counts by status

#### Entry Form (`/admin/entries/new`, `/admin/entries/[id]`)

A single React form component used for both create and edit. Performs client-side validation for immediate feedback and server-side validation (Server Action) before writing to the database.

Validates (Requirement 6.6–6.7):
- All required fields populated
- `website_url` is a syntactically valid URL (checked for SYNTACTIC validity only, using the WHATWG `URL` constructor; the validator does NOT check reachability)
- On error: field-level error messages inline, input preserved

Reachability is established by manual browser-based verification by the Curator, not by the seed/form validator. Automated Health Checks run separately and may return 403/429 for valid live sources.

---

## Data Models

### Entry

The core record. All column types use native Postgres types via Drizzle's `pgTable` helpers.

```
Entry {
  id                  : uuid           PRIMARY KEY  DEFAULT gen_random_uuid()
  program_name        : text           NOT NULL
  organization_name   : text           NOT NULL
  description         : text           NOT NULL
  category            : text           NOT NULL     -- enum: Learning Programs | Career-Readiness Programs | Mentorship and Networking | Community Organizations | Scholarships and Financial Aid
  stage_eligibility   : text[]         NOT NULL     -- array of: High School | College Student | Recent Graduate / Early Career
  cost_classification : text           NOT NULL     -- enum: Free | Low-Cost | Paid
  borough             : text           NOT NULL     -- enum: Manhattan | Brooklyn | Queens | Bronx | Staten Island | Citywide
  neighborhood        : text           NULLABLE     -- sub-borough, optional
  tags                : text[]         NULLABLE     -- optional free-text tags for discovery (Postgres text array)
  latitude            : double precision NULLABLE   -- for point markers; null = borough-level only
  longitude           : double precision NULLABLE
  eligibility_notes   : text           NULLABLE     -- verbatim from source
  website_url         : text           NOT NULL
  source_org_name     : text           NOT NULL
  source_url          : text           NOT NULL
  last_verified_at    : timestamptz    NOT NULL
  hidden              : boolean        NOT NULL     DEFAULT false
  retired             : boolean        NOT NULL     DEFAULT false
  health_check_status : text           NULLABLE     -- ok | confirmed_broken | indeterminate_blocked | indeterminate_rate_limited | transient_failure | transient_server_error
  health_check_code   : integer        NULLABLE     -- last recorded HTTP status code
  health_last_ok_at   : timestamptz    NULLABLE     -- timestamp of last successful (2xx) health check
  created_at          : timestamptz    NOT NULL
  updated_at          : timestamptz    NOT NULL
}
```

### Row Level Security (RLS)

All tables in the Supabase Postgres database have RLS enabled. The following policies govern access:

**Entry table:**
- Public read (anon): the `anon` role may SELECT rows where `hidden = false AND retired = false`. This SELECT policy is scoped TO the `anon` role only.
- Curator access: granted to authenticated users whose TRUSTED `app_metadata.role` claim equals `'curator'`, checked via `auth.jwt() -> 'app_metadata' ->> 'role'`. `user_metadata` is NEVER used for authorization because it is user-editable; only `app_metadata` is server-controlled and embedded in the signed JWT. A matching curator may SELECT all rows (including hidden and retired entries) and INSERT/UPDATE rows. There is NO DELETE policy — entries are retired by setting `retired = true`, never deleted.
- Authenticated non-curator access: an authenticated user WITHOUT the `app_metadata.role = 'curator'` claim matches no entries SELECT policy (the public SELECT policy is scoped to `anon` only) and therefore receives ZERO rows, and cannot INSERT or UPDATE.
- Health check writes: the weekly cron route uses the server-only `SUPABASE_SECRET_KEY` (service_role), which BYPASSES RLS entirely. Therefore NO service_role RLS policy is defined — such a policy would be dead code. The restriction that health checks update only `health_check_status`, `health_check_code`, `health_last_ok_at`, and `hidden` is enforced in application code and tests, not via RLS.

**ContextIndicator table:**
- Public read: `anon` role may SELECT all rows.
- Write: no anon or authenticated write policy; rows are populated only via the seed/migration path using the secret key.

**No table permits public INSERT, UPDATE, or DELETE via the `anon` key.**

Public sign-ups and anonymous sign-in are disabled in the Supabase configuration (`config.jsonc`); the Curator account is provisioned manually with the `app_metadata.role = 'curator'` claim. This is a required manual setup step documented in the deployment guide.

These policies live in a dedicated `0001_rls.sql` migration; the initial `0000` table-creation migration is unchanged. They are enforced at the database level regardless of application-layer bugs.

Note that server-side Drizzle access over `DATABASE_URL` bypasses RLS, so public query helpers (such as `getEntries`) MUST always filter `hidden = false AND retired = false` in application code. RLS is a backstop for key-based (anon/authenticated) access paths, not the sole guarantee for server-side reads.

### ContextIndicator

Stores Context Indicators for the Comparison View. Loaded from a seed file; not editable in V1 Admin UI (Curator must edit the seed/migration to change them).

```
ContextIndicator {
  id           : uuid      PRIMARY KEY  DEFAULT gen_random_uuid()
  label        : text      NOT NULL     -- e.g., "Youth Population Estimate (ages 15–24)"
  borough      : text      NOT NULL     -- one row per borough per indicator type
  indicator_id : text      NOT NULL     -- groups rows for one logical indicator
  value        : double precision NOT NULL
  source_org   : text      NOT NULL
  source_url   : text      NOT NULL
  published_at : text      NOT NULL     -- ISO 8601 date string from the source
}
```

**Complete-borough enforcement**: a Context Indicator is only displayed if all five boroughs have a row for the same `indicator_id`. This is enforced at query time, not in the data model.

### Supabase Migration Workflow

Schema changes are applied via `drizzle-kit generate` (which produces SQL migration files) followed by `drizzle-kit migrate` against the Supabase Postgres connection string. For V1, the initial schema is applied via a single migration file checked into source control. The seed script connects to Supabase Postgres directly using the same Drizzle instance.

### Seed Data Loading

A `scripts/seed.ts` file reads a local `data/seed.json` file and inserts rows via Drizzle in a transaction. The same validation rules applied by the Admin Entry form (required fields, valid URL) are applied to each seed record before insertion; any invalid record is logged and rejected with a non-zero exit code (Requirement 10.5). URL validation checks only the *syntactic* validity of each URL via the WHATWG `URL` constructor and does NOT perform any reachability check. Reachability is established by manual browser-based verification by the Curator, not by the seed/form validator. Automated Health Checks run separately and may return 403/429 for valid live sources. The seed script is run once at V1 launch (`npm run db:seed`).

```
SeedRecord {   // shape of data/seed.json entries
  program_name        : string   required
  organization_name   : string   required
  description         : string   required
  category            : Category required
  stage_eligibility   : Stage[]  required
  cost_classification : Cost     required
  borough             : Borough  required
  neighborhood?       : string
  tags?               : string[]  -- optional free-text tags
  latitude?           : number
  longitude?          : number
  eligibility_notes?  : string
  website_url         : string   required (valid URL)
  source_org_name     : string   required
  source_url          : string   required (valid URL)
  last_verified_at    : string   required (ISO 8601 date)
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Filter conjunction returns only matching entries

*For any* combination of active filters (Borough, Category, Stage, Cost) and any Entry dataset, every Entry returned by the directory query must satisfy every selected filter value simultaneously, and no Entry that satisfies all active filters should be absent from the results.

**Validates: Requirements 1.3, 1.4**

### Property 2: Search results are subsets matching query terms

*For any* non-empty search query string and any Entry dataset, every Entry returned must have the query term present in at least one of program name, description, or tags (case-insensitive), and no Entry that satisfies the match should be absent.

**Validates: Requirements 1.2**

### Property 3: Health check status machine produces correct status and visibility

*For any* pair of HTTP status codes (initial response, retry response), the health check processor must produce the correct `health_check_status` value and `hidden` flag: `hidden = true` only when both the initial and retry responses are 404 or 410; all other outcome pairs (403, 429, 5xx, timeout, 2xx) must leave `hidden` unchanged and set the appropriate indeterminate or transient status string.

**Validates: Requirements 4.5, 11.2, 11.3, 11.4, 11.5, 11.6, 11.8, 11.10**

### Property 4: Stale and queue thresholds are applied consistently

*For any* Entry and any current timestamp, the stale-data warning appears on the public detail page if and only if `now - last_verified_at >= 180 days`, and the Entry appears in the admin verification queue if and only if `now - last_verified_at >= 150 days`. Both thresholds are computed from the same `last_verified_at` field using the same arithmetic.

**Validates: Requirements 4.4, 6.5, 9.1, 9.2**

### Property 5: Seed and form validation reject invalid records consistently

*For any* record (whether submitted via the Admin form or the seed script), if it is missing any required field or contains a syntactically invalid URL (one that the WHATWG `URL` constructor rejects), the record must be rejected with a field-level error message; no row is written to the database for that record. The same acceptance/rejection decision is produced by both validators for the same input.

**Validates: Requirements 6.6, 6.7, 10.5**

### Property 6: Context Indicator display requires complete borough coverage

*For any* `indicator_id`, the Comparison View displays that indicator if and only if the `ContextIndicator` table contains a row for each of the five boroughs under that `indicator_id`. Any indicator with fewer than five borough rows must not appear, regardless of which boroughs are present.

**Validates: Requirements 3.4**

### Property 7: Hidden and retired entries are excluded from all public results

*For any* Entry with `hidden = 1` or `retired = 1`, that Entry must not appear in any public directory query result, search result, map marker set, or Comparison View count — regardless of filter combination or current timestamp.

**Validates: Requirements 4.5, 6.4**

### Property 8: Entry detail completeness — all required fields present

*For any* valid Entry stored in the database, the rendered Entry detail page must include: program name, organization name, description, eligibility notes (verbatim, unchanged), cost, location or service area, website URL, source organization name, source URL, and verification date. No field may be transformed, paraphrased, or omitted.

**Validates: Requirements 1.5, 1.7, 4.1**

### Property 9: Count accuracy across Map and Comparison Views

*For any* Entry dataset, the Entry count displayed for a given Borough (in the Map View) and for a given Borough × Category cell (in the Comparison View) must equal the exact count of non-hidden, non-retired Entries associated with that Borough or Borough × Category combination in the database.

**Validates: Requirements 2.2, 3.1**

### Property 10: No composite fields in public API responses

*For any* Entry dataset, the data returned by the map and comparison API endpoints must contain only raw Entry counts and individual Entry fields; no computed composite or multi-indicator numeric field may appear in any public API response.

**Validates: Requirements 2.5, 3.5**

### Property 11: Directory filtering produces no server-side data writes

*For any* set of URL query parameters submitted to the public directory endpoint, the operation must produce zero writes to any database table as a side effect. The request is fully read-only.

**Validates: Requirements 5.3**

### Property 12: Entry data round-trip fidelity

*For any* Entry created or updated via the Admin Interface, retrieving that Entry from the database must return field values that are byte-for-byte identical to the values submitted — no truncation, encoding change, whitespace normalization, or other transformation may occur to any text field.

**Validates: Requirements 1.7, 6.3**

---

## Error Handling

### Directory and Search

- If the database query fails, the directory page renders a user-friendly error state ("Something went wrong loading programs — please try again") with a retry link. The error is logged server-side. No stack traces are exposed to the browser.
- If no Entries match the active filters, the empty state message is displayed with filter-broadening suggestions (Requirement 1.6). This is a data condition, not an error.

### Map View

- If the GeoJSON borough file fails to load, the map renders with a plain tile layer and an inline notice: "Borough boundaries could not be loaded. Try refreshing." Entry markers still display if the Entry API succeeded.
- If the Entry API fails, the map shows a notice and falls back to showing the base map with no markers.

### Admin Entry Form

- Server-side validation errors (missing field, invalid URL) are returned as structured JSON from the Server Action and rendered as inline field-level messages. The Curator's input is preserved in form state (Requirement 6.7).
- Saving an Entry that would exceed the database write timeout surfaces a toast notification: "Save failed — please try again."

### Health Check Route

- The route is protected by a secret token in the `Authorization` header (set in Vercel Cron config and stored as an environment variable). Requests without the correct token return 401.
- The health-check route uses the Supabase secret key (`SUPABASE_SECRET_KEY`) to write health check results. This key is stored as a server-only environment variable and is never exposed to the browser or public API.
- Health check requests are issued with a concurrency limit of 5 simultaneous outbound requests (using `p-limit`). Each individual request has a timeout of 10 seconds. Requests include a `User-Agent` header identifying the tool: `OpportunityMap-HealthCheck/1.0 (+${process.env.NEXT_PUBLIC_APP_URL})`. The contact URL is read from the `NEXT_PUBLIC_APP_URL` environment variable and must be set before deploying. This avoids hard-coding a domain that may not yet be registered.
- If the health check for a single Entry errors unexpectedly (network exception, DNS failure), that Entry's status is set to `transient_failure` and the batch continues. The route returns a 200 with a summary including any error counts, so Vercel Cron does not suppress the response.
- Partial failures (some entries checked, some not) are recorded; the next weekly run will cover unchecked entries.

### Auth

- Supabase Auth enforces its own login rate-limiting. Failed attempts return a generic "Invalid credentials" message with no detail about which field was wrong. Expired or missing sessions redirect to `/admin/login`.

---

## Testing Strategy

### Unit Tests (Vitest)

Unit tests cover specific logic, edge cases, and error conditions. Focus areas:

- **Filter query builder**: concrete examples of each filter type, combinations, and the empty-result case.
- **Stale-data logic**: exact boundary values — 179 days → no warning; 180 days → warning (>= 180 boundary); 149 days → not in queue; 150 days → admin queue (>= 150 boundary).
- **Health check status machine**: each HTTP status code and retry sequence produces the correct status value and `hidden` flag.
- **URL validation**: a set of valid and invalid URL strings against the WHATWG `URL` constructor.
- **Seed validator**: records with each missing required field, records with invalid URLs, and a fully valid record.
- **Context Indicator display logic**: indicator with 5-borough coverage shown; indicator with 4-borough coverage not shown.

Unit tests do not hit the database or network. The Drizzle query layer is tested against a local Postgres test instance via the Supabase local dev stack.

### Property-Based Tests (Vitest + fast-check)

Each property test runs a minimum of 100 iterations. Test tags use the format: **Feature: opportunity-map, Property {N}: {short title}**

- **Property 1** (filter conjunction): generate random Entry datasets and filter combinations (Borough, Category, Stage, Cost); assert all returned entries satisfy every active filter and no satisfying entry is excluded.
- **Property 2** (search subset): generate random Entry datasets and query strings; assert every returned entry has the query term in name/description/tags, and no matching entry is absent.
- **Property 3** (health check status machine): generate random (initial status code, retry status code) pairs; assert the resulting `health_check_status` string and `hidden` flag match the specification exactly for every outcome.
- **Property 4** (stale/queue thresholds): generate random Entry timestamps and current timestamps; assert warning and queue flags are set by exactly the 180-day and 150-day thresholds respectively.
- **Property 5** (seed/form validation rejects invalid records): generate random records with any required field missing or any URL invalid; assert rejection with field-level error and zero DB writes.
- **Property 6** (Context Indicator coverage): generate random sets of ContextIndicator rows with 1–5 borough coverage; assert only indicators with all five boroughs are shown.
- **Property 7** (hidden/retired exclusion): generate random Entry sets with mixed `hidden`/`retired` flags; assert no hidden or retired entry appears in any public query result.
- **Property 8** (Entry detail completeness): generate random Entry objects; render the detail component; assert all 10 required fields are present and unchanged.
- **Property 9** (count accuracy): generate random Entry datasets with varied hidden/retired/borough/category combinations; assert Map View borough counts and Comparison View cell counts match exact database counts.
- **Property 10** (no composite fields): generate random Entry datasets; assert the map and comparison API responses contain no composite or multi-indicator derived numeric field.
- **Property 11** (stateless filtering): generate random filter parameter sets; assert zero DB writes occur during any directory endpoint request.
- **Property 12** (data round-trip fidelity): generate random Entry field values; assert stored and retrieved values are identical with no transformation.

### Integration Tests

Integration tests use a local Supabase dev stack (`supabase start`) for a real Postgres test database (fixtures are applied before each suite and torn down after):

- Directory search with real query parameters end-to-end.
- Admin entry create/edit/retire flow via Server Actions.
- Health check API route with mocked `fetch` for external URLs but using a real Supabase Postgres connection for reads and writes.
- Seed script loading a fixture JSON and validating the resulting database state.

### Accessibility Tests

- `axe-core` via `@axe-core/react` on all public pages in CI — zero violations at WCAG 2.1 AA level required to pass.
- Manual keyboard navigation walkthrough for the Map View and filter bar before each release.

### Performance

- Lighthouse CI configured to fail the build if LCP > 2.5s or CLS > 0.1 on the simulated mid-range mobile profile (Requirement 8.2–8.3).
- Run against the Directory page, Entry detail page, and Map View as the highest-weight pages.
