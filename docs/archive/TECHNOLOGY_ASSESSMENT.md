# Technology Assessment

**Decision objective:** Add compelling spatial visualization and trustworthy
opportunity intelligence without replacing working foundations.

## Executive recommendation

Keep the existing Next.js + React + PostgreSQL architecture. Adopt PostGIS when
the spatial data model is normalized, and replace the Leaflet map with MapLibre
when a defined visual experience requires vector styling and 3D. Add deck.gl
only for evidence-backed analytical layers. Introduce a server-side LLM gateway
for schema-constrained curator assistance after source snapshots and review
workflows exist.

Do not migrate to MERN, MongoDB, Svelte, or SvelteKit. Do not add Three.js merely
to claim a 3D feature.

## Evaluation method

Each technology is evaluated against seven questions:

1. Which user or engineering problem does it solve?
2. How well does it fit the current codebase?
3. What measurable benefit should it produce?
4. What is the implementation complexity?
5. What migration and operating risks does it add?
6. Is adoption necessary for the proposed product?
7. When should it be considered?

Priority definitions:

- **P0:** Foundational; begin before dependent intelligence features.
- **P1:** High value after the foundation is ready.
- **P2:** Conditional optimization or experience enhancement.
- **P3:** Defer; no current problem justifies it.
- **Reject:** Creates negative value for the current architecture.

## Summary matrix

| Technology         | Current state | Compatibility            | Complexity  | Necessary?                   | Priority | Decision                              |
| ------------------ | ------------- | ------------------------ | ----------- | ---------------------------- | -------- | ------------------------------------- |
| MERN stack         | Not used      | Low                      | Very high   | No                           | Reject   | Do not migrate                        |
| MongoDB            | Not used      | Low                      | High        | No                           | Reject   | Keep PostgreSQL                       |
| React              | Core frontend | Native                   | Low         | Yes                          | P0       | Keep and deepen                       |
| Svelte / SvelteKit | Not used      | Low                      | Very high   | No                           | P3       | Prototype only outside production     |
| MapLibre GL JS     | Not used      | High with React          | Medium      | Conditional                  | P1       | Replace Leaflet after map spec        |
| deck.gl            | Not used      | High with React/MapLibre | Medium-high | Conditional                  | P2       | Add for validated analytical layers   |
| Three.js           | Not used      | Medium                   | High        | No                           | P3       | Avoid until a specific 3D need exists |
| PostgreSQL         | Core database | Native                   | Low         | Yes                          | P0       | Keep                                  |
| PostGIS            | Not enabled   | Native extension         | Medium      | Yes for spatial intelligence | P1       | Adopt incrementally                   |
| LLM APIs           | Not used      | High server-side         | Medium      | Useful, not foundational     | P1       | Curator assistance first              |
| Agent workflows    | Not used      | Medium                   | High        | No for V1                    | P2       | Bounded jobs, not autonomous loops    |

## 1. MERN stack

### Problem it solves

MERN is a three-tier JavaScript stack: MongoDB for document storage, Express and
Node for the server layer, and React for the UI. It is useful when a team wants
to begin a new application with one JavaScript-centric stack and a document
database. MongoDB's official overview describes that architecture and the JSON
flow between layers: [MERN stack overview](https://www.mongodb.com/zh-cn/resources/languages/mern-stack).

### Compatibility

Low. The project already has React, but Next.js supplies routing, server
rendering, Route Handlers, Server Actions, caching, and deployment integration.
Adding Express would duplicate the existing backend-for-frontend. Replacing
PostgreSQL with MongoDB would invalidate Drizzle models, migrations, RLS,
Postgres arrays, transactional seeding, and Supabase integration.

### Expected benefits

- Familiar JavaScript across layers.
- Flexible document records for raw source captures.

Neither benefit requires a migration. TypeScript already spans the application,
and raw source JSON can be stored in PostgreSQL `jsonb` alongside relational
published data.

### Complexity and migration risks

- Rebuild authentication and authorization boundaries.
- Reimplement RLS-like controls in application logic.
- Rewrite queries, seed transactions, migrations, tests, and hosting.
- Operate a second database or perform a risky data migration.
- Lose straightforward relational constraints for providers, sources,
  snapshots, changes, opportunities, and subscriptions.

### Decision

**Reject.** MERN solves no current product limitation. A separate Node worker may
eventually run discovery jobs, but that does not require Express or MongoDB.

## 2. MongoDB

### Problem it solves

MongoDB stores flexible BSON documents and can be effective when records have
highly variable shapes or when an application is designed around aggregate
documents.

### Compatibility

Low. The published opportunity model is relational and benefits from
transactions, constraints, RLS, spatial extensions, and joins across providers,
sources, cycles, snapshots, decisions, and subscriptions.

### Expected benefits

- Convenient storage for heterogeneous raw source payloads.
- Flexible early experimentation with connector-specific fields.

PostgreSQL `jsonb` provides the required raw-payload flexibility without adding
a second operational database.

### Complexity and risks

- Dual-database consistency and backup policies.
- Duplicate identity models and data-access layers.
- Harder traceability between raw evidence and published relational facts.
- Reimplementation of the existing authorization model.

### Decision

**Reject for the primary system.** Consider object storage for large raw HTML or
documents and PostgreSQL `jsonb` for normalized fetch metadata before considering
MongoDB.

## 3. React

### Problem it solves

React provides the component and state model for interactive filtering,
curation, maps, comparisons, and future radar experiences.

### Compatibility

Native. React 19 is already the core UI runtime. Next.js App Router uses Server
Components, Suspense, and Server Functions, which fit the existing server-first
architecture: [Next.js App Router](https://nextjs.org/docs/app).

### Expected benefits

- No migration cost.
- Mature integration with MapLibre, deck.gl, testing tools, and accessibility
  tooling.
- Server Components keep non-interactive pages light.
- Server Actions already support curator mutations in one round trip:
  [Next.js data mutation guidance](https://nextjs.org/docs/app/getting-started/mutating-data).

### Complexity and risks

Low for continued use. The primary risk is turning the whole application into a
client-rendered dashboard. GPU maps and radars should remain isolated Client
Components behind server-rendered context, fallbacks, and loading boundaries.

### Decision

**Keep. P0.** Build a small design system and visualization boundary rather than
changing frameworks.

## 4. Svelte and SvelteKit

### Problem they solve

Svelte compiles declarative components into optimized JavaScript. SvelteKit adds
routing, server rendering, data loading, prerendering, and deployment—the same
application-layer responsibilities Next.js currently supplies. Official Svelte
documentation explicitly positions SvelteKit as comparable to Next for Svelte
applications: [SvelteKit introduction](https://svelte.dev/docs/kit/introduction).

### Compatibility

Low for an in-place product migration. Existing React components, Server
Actions, middleware, test fixtures, and Next.js routes cannot be reused directly.

### Expected benefits

- Concise components.
- Potentially smaller client code for some interactive interfaces.
- Strong standalone visualization prototype experience.

### Complexity and migration risks

- Full frontend and backend framework rewrite.
- Two component ecosystems if adopted incrementally.
- Rebuild authentication, routing, server rendering, forms, error states, and
  deployment.
- Split team attention without a measured performance problem.

### Decision

**Do not adopt in production. P3.** It is reasonable for an isolated design
prototype or technical learning exercise, but it is not a product architecture
recommendation.

## 5. MapLibre GL JS

### Problem it solves

MapLibre is an open-source TypeScript mapping library with GPU-accelerated vector
tile rendering and a style specification. It supports data-driven styling,
heatmaps, clusters, globe projection, terrain, building extrusions, animation,
and custom 3D layers: [MapLibre GL JS](https://maplibre.org/projects/gl-js/).

### Compatibility

High. It can live inside the existing map Client Component and consume GeoJSON
or vector sources returned by Next.js. The accessible list, filters, and query
layer can remain unchanged during renderer replacement.

### Expected benefits

- A distinctive NYC basemap and consistent brand styling.
- Smooth camera motion, pitch, bearing, and building extrusions.
- Native clustering and heatmap layers.
- Better large-marker performance than DOM-heavy Leaflet markers.
- A platform for future deck.gl or custom layers.

### Complexity

Medium. Work includes renderer replacement, tile/style provider selection,
React lifecycle integration, popup/focus behavior, attribution, mobile
performance, WebGL fallbacks, and automated canvas-map tests.

### Migration risks

- Tile-service cost, licensing, availability, and attribution.
- Accessibility regression if the map becomes the only interaction surface.
- GPU/battery cost on low-end phones.
- Attractive but misleading density layers built from incomplete coverage.
- Bundle increase.

### Decision

**Adopt in Phase 2, P1**, after the map experience and spatial data contract are
specified. Start with a 2.5D NYC map and progressive enhancement. Preserve the
plain-list alternative and offer a reduced-motion/visuals-lite mode.

## 6. deck.gl

### Problem it solves

deck.gl is a GPU-powered framework for large-scale visual exploratory analysis.
It composes reusable layers and integrates with React and MapLibre. Its catalog
includes GeoJSON, arcs, paths, points, grids, hexagons, contours, and heatmaps:
[deck.gl overview](https://deck.gl/) and
[layer catalog](https://deck.gl/docs/api-reference/layers).

### Compatibility

High after MapLibre adoption. deck.gl can overlay MapLibre or run standalone.
Its React APIs fit the current stack.

### Expected benefits

- Time-based opportunity signal layers.
- Hexbin or grid aggregation at larger data volumes.
- Animated flow or change layers where the data supports them.
- Reusable analytical views for curator operations.

### Complexity

Medium-high. Data must be transformed into layer-specific typed structures,
rendering must be profiled on mobile, interactions must synchronize with the
directory, and accessible equivalents must be maintained.

### Migration risks

- Over-engineering for tens or hundreds of records.
- False precision and visually persuasive but statistically weak heatmaps.
- WebGL context and bundle pressure when combined with MapLibre.
- Hard-to-test canvas interactions.

### Decision

**Conditional P2.** Do not include deck.gl in the first MapLibre spec. Add it
when a named layer has sufficient data and a user decision it improves.

## 7. Three.js

### Problem it solves

Three.js is a general-purpose JavaScript 3D rendering library. It is appropriate
for custom 3D scenes, models, shaders, and interactions that mapping libraries do
not supply. MapLibre supports bridging to Three.js for custom models:
[MapLibre + Three.js example](https://maplibre.org/maplibre-gl-js/docs/examples/add-3d-tiles-3d-objects-and-models-using-threejs/).

### Compatibility

Medium. It can run in a React Client Component or MapLibre custom layer, but the
project does not currently have a Three.js rendering, asset, animation, or
testing pipeline.

### Expected benefits

- Bespoke NYC models or storytelling scenes.
- Highly differentiated animation.

### Complexity and risks

High. Camera math, lighting, assets, performance, memory cleanup, accessibility,
fallbacks, and interaction design would become product responsibilities.

### Decision

**Defer, P3.** MapLibre building extrusions can provide the desired 3D character
first. Adopt Three.js only for an approved feature that MapLibre and deck.gl
cannot deliver.

## 8. PostgreSQL

### Problem it solves

PostgreSQL supplies transactional, relational storage for the trustworthy
publication system. It supports structured fields, arrays, JSON, full-text
search, constraints, views, and extensions.

### Compatibility

Native. Supabase Postgres, Drizzle migrations, RLS, seeds, tests, and production
assumptions are already built around it.

### Expected benefits

- One source of truth for current facts, provenance, review decisions, spatial
  data, subscriptions, and embeddings.
- Strong transactions for curator approval and publication.
- Mature query and indexing model.

### Complexity and risks

Low to keep. Schema normalization requires careful migrations and backward
compatibility, but is substantially safer than database replacement.

### Decision

**Keep, P0.** Use relational tables for published facts and workflows, `jsonb`
for connector-specific raw metadata, and object storage for large snapshots.

## 9. PostGIS

### Problem it solves

PostGIS extends PostgreSQL to store, index, query, and analyze geometry,
geography, and raster data with SQL: [PostGIS overview](https://postgis.net/).
It supports indexed operations such as proximity, containment, intersection,
service-area membership, and aggregation.

### Compatibility

High. Supabase exposes PostGIS as a PostgreSQL extension, so the project can add
it without changing databases:
[Supabase Postgres extensions](https://supabase.com/features/postgres-extensions).

### Expected benefits

- Replace disconnected latitude/longitude columns with a validated point.
- Represent provider locations and service areas separately.
- Query opportunities within a radius or transit-informed geography.
- Produce server-side borough/hex aggregations.
- Add GiST spatial indexes.

### Complexity

Medium. The team must define SRIDs, geometry versus geography, geocoding
provenance, service-area semantics, migration/backfill rules, and Drizzle/raw SQL
boundaries.

### Migration risks

- Invented coordinates or confusing program location with eligibility area.
- Incorrect coordinate order or SRID.
- Geocoding privacy/licensing concerns.
- Spatial queries presented as eligibility decisions.

### Decision

**Adopt incrementally, P1.** First normalize `locations` and `service_areas`,
preserve provenance, and backfill only verified geometry. Keep nullable scalar
coordinates during a compatibility window.

## 10. LLM APIs

### Problem they solve

LLMs can convert varied official source text into candidate structured fields,
summarize changes, generate plain-language curator assistance, and support
evidence-grounded briefings. Structured-output APIs can constrain non-refusal
model output to a supplied JSON Schema, while application code still handles
errors and business rules:
[OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs).

Embeddings can support semantic search, clustering, duplicate candidates, and
recommendations:
[OpenAI embeddings](https://developers.openai.com/api/docs/guides/embeddings).
Supabase can store vectors with pgvector:
[Supabase vector columns](https://supabase.com/docs/guides/ai/vector-columns).

### Compatibility

High through a server-only gateway or background job. The current validation
module can validate model output before it becomes a candidate. No model key or
prompt should enter the browser bundle.

### Expected benefits

- Faster curator review of varied provider pages.
- Evidence-linked candidate extraction.
- Semantic duplicate suggestions.
- Better natural-language search and transparent “why this matches” text.
- Weekly brief generation from approved change events.

### Complexity

Medium for bounded extraction; high for public recommendations or autonomous
agents. Requirements include prompt/version storage, cost controls, retries,
redaction, structured validation, provenance, evaluation datasets, latency
budgets, and provider failure handling.

### Risks

- Hallucinated deadlines, pay, or eligibility.
- Prompt injection from provider pages.
- Silent model drift and nondeterminism.
- Sensitive preference leakage.
- Cost spikes and rate limits.
- Model-generated explanations that imply eligibility.

### Decision

**P1 after source snapshots.** Start with curator-only extraction and change
summaries. Require source spans, deterministic validation, and human approval.
Pin model versions and maintain evaluation fixtures; current OpenAI guidance also
recommends model pinning and prompt evaluations for production behavior:
[text generation guidance](https://developers.openai.com/api/docs/guides/text).

## 11. AI agent workflows

### Problem they solve

Agent workflows can coordinate discovery, fetching, extraction, comparison,
review routing, and briefing generation across multiple tools and sources.

### Compatibility

Medium. The current health sweep already demonstrates a safe orchestration
pattern: independent tasks, bounded concurrency, graceful failure, and a human
review queue. That pattern can be extended without adopting an open-ended agent
framework.

### Expected benefits

- Repeatable source sweeps.
- Tool-specific retries and observability.
- Clear separation between discovery, extraction, validation, and publication.

### Complexity and risks

High if implemented as an autonomous loop. Tool permissions, termination,
idempotency, replay, prompt injection, cost, and partial failure must all be
controlled.

### Decision

**P2.** Build deterministic workflow orchestration first:

```text
discover -> fetch -> snapshot -> extract -> validate -> dedupe -> review
```

Use LLM calls as bounded steps inside this state machine. Do not allow an agent
to publish, message users, or alter eligibility facts without an explicit
approval transition.

## Recommended adoption sequence

1. **PostgreSQL schema normalization and intelligence events** — P0.
2. **Source snapshots, deterministic change detection, and review queue** — P0.
3. **PostGIS service-area and verified-location model** — P1.
4. **MapLibre visual system and accessible 2.5D map** — P1.
5. **Curator-only structured LLM extraction with evaluations** — P1.
6. **Transparent matching and browser-local radar** — P1/P2.
7. **Opt-in alerts and weekly briefing** — P2.
8. **deck.gl analytical layers** — P2 when data volume supports them.
9. **Three.js custom scenes** — P3 only with a defined requirement.
