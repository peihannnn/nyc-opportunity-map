# Development Roadmap

## Roadmap objective

Evolve the working directory into a trustworthy NYC Opportunity Intelligence
platform through five dependency-ordered phases. The order matters: reliable
change-aware data must exist before advanced maps, AI recommendations, alerts,
or growth loops can be credible.

## Delivery principles

1. Every phase begins with a requirements-first Kiro spec.
2. Application behavior is changed only after requirements, design, and tasks
   are approved and traceable.
3. Existing public routes remain working throughout incremental migrations.
4. No automated system publishes factual opportunity changes without curator
   approval in Phases 1–3.
5. Every visual layer has an accessible text/table equivalent.
6. Every AI feature has an evaluation set, fallback, cost limit, and provenance.
7. “Real time” is reserved for sources that genuinely update in real time.

## Roadmap overview

| Phase                                      | Outcome                                                | Primary dependency                  | Exit signal                                             |
| ------------------------------------------ | ------------------------------------------------------ | ----------------------------------- | ------------------------------------------------------- |
| 1. Data Foundation and Reliability         | Change-aware, reviewable opportunity data              | Current Postgres/curator foundation | Curator can approve evidence-linked changes             |
| 2. Visual Identity and Interactive Mapping | Distinctive, accessible 2.5D NYC exploration           | Verified spatial data               | Map improves discovery without misleading users         |
| 3. AI Intelligence and Personalization     | Evidence-grounded assistance and transparent matching  | Snapshots, events, eval fixtures    | AI saves curator/user time without factual regressions  |
| 4. Growth and Shareability                 | Repeat value through radar, briefings, sharing, alerts | Stable matching and event delivery  | Qualified return use and application handoffs grow      |
| 5. Production Readiness                    | Operable, secure, measurable public service            | All prior phases                    | Launch SLOs, accessibility, security, and runbooks pass |

---

# Phase 1: Data Foundation and Reliability

## Outcome

Opportunity Map becomes a change-aware publication system. The application can
capture what an official source said, detect material differences, group likely
duplicates, and let a curator approve or reject changes before publication.

## Requirements

- Maintain a registry of official sources and their discovery/fetch cadence.
- Store immutable source snapshots or references to snapshot objects.
- Preserve fetch time, content hash, response state, canonical URL, and parser
  version.
- Produce normalized candidate records without modifying public listings.
- Identify field-level additions, removals, and changes.
- Group likely duplicate candidates using deterministic rules first.
- Give curators side-by-side evidence and explicit decisions: approve, edit,
  reject, merge, mark new cycle, or defer.
- Track source URL and direct application URL health separately.
- Preserve every publication/review decision in an audit trail.
- Re-baseline existing Kiro tasks and README status against code evidence.
- Complete the V1 schema gaps for opportunity type, structured age, service
  area, start timing, duration, participant cost, and application instructions.

## Technical design

Recommended relational additions:

```text
providers
sources
source_runs
source_snapshots
opportunities
application_cycles
candidate_opportunities
candidate_evidence
change_events
duplicate_groups
review_decisions
url_check_events
```

Key rules:

- `source_snapshots` and `review_decisions` are append-only.
- Current published state remains queryable without replaying all events.
- Every candidate field can reference one or more evidence spans.
- A publication transaction updates the current record and writes the decision
  event atomically.
- Large HTML/PDF bodies may live in Supabase Storage; PostgreSQL stores hashes,
  metadata, and object references.
- Existing `entries` reads remain supported during a compatibility migration.

Initial source adapters should implement a small interface:

```text
discover(context) -> discovered URLs
fetch(url) -> response metadata + body reference
extract(snapshot) -> candidate fields + evidence
```

Phase 1 extraction should begin deterministic/manual. An LLM adapter may be
spiked behind the candidate interface but must not be required for the exit
criteria.

## Implementation tasks

1. Reconcile `requirements.md`, `design.md`, `tasks.md`, and README with the
   current implementation.
2. Define source, snapshot, candidate, evidence, change, duplicate, and decision
   domain types.
3. Write versioned Drizzle migrations with compatibility views/backfill.
4. Add indexes for canonical URL, provider/title key, status, deadline,
   verification date, content hash, and review state.
5. Implement snapshot capture with content-size, content-type, timeout, and SSRF
   protections.
6. Extend health checks to direct next-step URLs and append-only events.
7. Implement deterministic field comparison and materiality rules.
8. Implement normalized-key duplicate candidate generation.
9. Build curator queues for new candidates, changes, duplicates, stale records,
   broken links, and deferred decisions.
10. Add close, hide, retire, reverify, merge, and new-cycle actions.
11. Curate the first 40 launch-quality paid-work/free-training records.
12. Document the source inclusion policy, review SLA, and rollback procedure.

## Dependencies

- Existing Supabase Postgres, Drizzle, Auth, curator role, validation, and health
  worker.
- Named curator and review cadence.
- Legal/terms review for selected source families.
- Storage policy for captured public content.

## Acceptance criteria

- A source run can fail one adapter without aborting others.
- Re-fetching unchanged content creates no duplicate material change.
- Every proposed field displays its exact supporting evidence and snapshot.
- Curator approval atomically writes the published fact and audit decision.
- Rejecting a candidate never alters the public listing.
- Duplicate suggestions never merge automatically.
- Source and application URLs have independent event histories.
- Closed, hidden, and retired states behave according to the V1 contract.
- At least 40 actionable public listings meet the PRD inventory mix and
  freshness gates.
- Existing directory, detail, map, comparison, and admin routes remain working.

## Testing strategy

- Property tests for snapshot idempotency and change materiality.
- Unit tests for each adapter and parser using stored fixtures.
- Contract tests for adapter result shapes.
- Integration tests for candidate-to-approval transactions.
- RLS tests for public, non-curator, curator, and service roles.
- Failure injection for timeouts, 403, 404/410, 429, 5xx, malformed content,
  oversized bodies, and partial persistence failures.
- Migration and rollback tests against a production-like database copy.
- Curator keyboard-flow tests for every review decision.

## Success metrics

- ≥95% of published factual fields linked to evidence spans.
- 100% of public records meet the actionable-field contract.
- Median candidate review time under five minutes for clean updates.
- Duplicate suggestion precision ≥90% on a labeled validation set.
- No unreviewed automated field reaches the public product.
- Median open-listing verification age ≤30 days.
- Confirmed-broken application links at launch: 0.

---

# Phase 2: Visual Identity and Interactive Mapping

## Outcome

Opportunity Map gains a distinctive, accessible NYC spatial experience that
communicates service area, verified attendance locations, deadlines, and recent
changes without implying that catalog density equals opportunity access.

## Requirements

- Define an Opportunity Intelligence visual system and motion language.
- Separate service eligibility geography from physical attendance location.
- Add verified spatial types and provenance.
- Replace Leaflet with MapLibre behind the existing map route.
- Support flat and pitched 2.5D modes.
- Provide clusters, filters, synchronized results, and time horizons.
- Provide a visuals-lite/reduced-motion mode.
- Preserve complete keyboard and screen-reader alternatives.
- Render density only above an approved data threshold.

## Technical design

- Enable PostGIS in Supabase.
- Add `locations` with `geography(Point, 4326)` and `service_areas` with borough,
  citywide, remote, or verified geometry semantics.
- Create GiST indexes and server queries for containment/proximity.
- Keep MapLibre inside a dynamically loaded Client Component.
- Return versioned GeoJSON from a dedicated read endpoint; do not expose curator
  fields.
- Use MapLibre-native sources/layers first: symbols, clusters, fills, heatmap,
  and building extrusion.
- Add deck.gl only in a later sub-spec for a named high-volume layer.
- Preserve the accessible result list as the canonical fallback.

## Implementation tasks

1. Conduct mobile-first map concept and five-person comprehension testing.
2. Define map questions, layer semantics, legends, thresholds, and disclaimers.
3. Add PostGIS migrations and verified spatial backfill tooling.
4. Add geocoding provenance and manual confirmation workflow.
5. Build versioned spatial API projection and caching rules.
6. Implement MapLibre base map, NYC bounds, attribution, and design tokens.
7. Add result synchronization, clustering, filters, and selection deep links.
8. Add building extrusion at appropriate zoom and a flat-map toggle.
9. Add deadline horizon and verified-change layers.
10. Implement visuals-lite, reduced motion, WebGL failure, and low-memory paths.
11. Add static/table alternatives and downloadable data description.
12. Remove Leaflet only after functional parity and regression approval.

## Dependencies

- Phase 1 spatially trustworthy inventory.
- Vector tile/style provider with acceptable cost, terms, attribution, and SLA.
- Design prototype and accessibility review.
- Mobile performance budget.

## Acceptance criteria

- The same filter state produces equivalent directory and map results.
- Location and service area are visually and textually distinguishable.
- No unverified coordinate is rendered.
- Every map insight can be reached through a non-canvas control or list.
- A user can find and open a listing using keyboard navigation alone.
- Visuals-lite is available and remembered locally.
- The map works at 320px and degrades to the list when WebGL fails.
- LCP ≤2.5 seconds and CLS ≤0.1 on the agreed mobile test profile, excluding
  third-party tile outages from product logic.

## Testing strategy

- Unit/property tests for spatial projection and count equivalence.
- PostGIS integration tests for containment, distance, and service area.
- Playwright tests for selection, filters, deep links, and fallbacks.
- Map canvas tests using rendered-feature queries where practical.
- axe plus manual keyboard and screen-reader walkthrough.
- Visual regression for map states and legends.
- Mobile GPU, memory, battery, reduced-motion, and poor-network profiling.

## Success metrics

- Higher detail-open rate from map sessions without a drop in directory use.
- ≥80% of test participants correctly explain service area versus location.
- Map task completion within the PRD usability threshold.
- <2% WebGL/fallback error rate on supported devices.
- No increase in critical accessibility defects.
- Visuals-lite use informs, rather than penalizes, future rendering decisions.

---

# Phase 3: AI Intelligence and Personalization

## Outcome

AI reduces curator effort and improves discovery while remaining evidence-bound,
explainable, optional, and unable to publish factual changes autonomously.

## Requirements

- Create a provider-neutral server-side model gateway.
- Use strict schemas for candidate extraction.
- Require evidence spans for every extracted factual field.
- Store prompt, schema, model, and extraction versions.
- Add duplicate suggestions using embeddings plus deterministic features.
- Add semantic search and transparent matching.
- Keep hard eligibility and status rules deterministic.
- Build labeled evaluation datasets before public release.
- Provide a no-AI fallback for all essential workflows.

## Technical design

```text
snapshot
  -> sanitization / prompt-injection boundary
    -> structured extraction
      -> business validation
        -> evidence verification
          -> candidate queue

published listing + explicit user preferences
  -> hard constraint filter
    -> lexical + optional vector retrieval
      -> transparent rerank
        -> explanation assembled from matched facts
```

- Enable pgvector only after a documented embedding use case and evaluation set.
- Store embeddings with model/version metadata; re-embed through explicit jobs.
- Use structured outputs for extraction, then apply existing business validation.
- Prefer deterministic explanation templates over free-form claims.
- Do not send sensitive user data to model providers.
- Cache stable extraction results by snapshot hash and version.

## Implementation tasks

1. Define AI threat model, data policy, cost ceiling, and provider abstraction.
2. Create 100+ labeled source snapshots with expected structured fields.
3. Implement schema-constrained extraction into candidate records.
4. Implement evidence-span validation and unsupported-field rejection.
5. Add extraction review UI and curator correction capture.
6. Create duplicate benchmark and hybrid duplicate suggestions.
7. Add semantic search behind a feature flag.
8. Implement transparent match reasons from structured constraints.
9. Add prompt/model versioning, traces, latency, token, and error metrics.
10. Add fallback behavior and kill switches.
11. Run red-team tests for prompt injection and malicious source text.
12. Conduct seeker usability tests for recommendation explanations.

## Dependencies

- Phase 1 snapshots, evidence, candidates, decisions, and audit trail.
- Approved model/data processing policy.
- Budget and secret management.
- Labeled evaluation fixtures and curator time.

## Acceptance criteria

- Extraction meets field-specific precision thresholds on a held-out set.
- Every accepted extraction has a valid source/evidence reference.
- Invalid, refused, incomplete, or unavailable model output creates no public
  write and produces a reviewable state.
- Duplicate suggestions meet the approved precision threshold and never merge
  automatically.
- Recommendation explanations contain only stored listing facts and user-entered
  preferences.
- Disabling the AI gateway leaves search, filtering, curation, and application
  handoff operational.
- Model/version changes cannot deploy without evaluation comparison.

## Testing strategy

- Golden extraction fixtures and schema/business-rule validation.
- Held-out precision/recall evaluation by field.
- Duplicate ranking metrics and curator override analysis.
- Prompt injection, long-content, multilingual, malformed HTML, and conflicting
  source tests.
- Cost, timeout, retry, refusal, and rate-limit tests.
- Recommendation invariants: hard constraints always hold.
- Human review of explanation clarity and eligibility language.

## Success metrics

- ≥30% reduction in median curator processing time.
- ≥95% precision for high-risk fields such as deadline, status, pay, and direct
  link before assisted approval is enabled.
- Zero autonomous public factual writes.
- Duplicate suggestion precision ≥90%.
- Semantic search improves successful detail opens in an A/B or task study.
- ≥80% of usability participants can explain why a result matched.

---

# Phase 4: Growth and Shareability

## Outcome

The product creates repeat value through shareable radars, calendars, opt-in
notifications, weekly intelligence briefings, and partner distribution without
requiring broad personal profiles.

## Requirements

- Browser-local radar and saved opportunities work without an account.
- Shared views reveal only intentional, non-sensitive preferences.
- Cross-device alerts require explicit opt-in and verified contact ownership.
- Notifications are event-driven, deduplicated, rate-limited, and revocable.
- Weekly briefings contain only approved listings and changes.
- Share images and previews remain accessible and link to canonical pages.
- Aggregate analytics avoid advertising trackers and sensitive segmentation.

## Technical design

- Local storage for unauthenticated saves and radar criteria.
- Signed, minimal share tokens or safe URL parameters for shareable filters.
- Optional account/subscription tables separated from public browsing.
- Notification outbox with idempotency keys and delivery events.
- Briefing artifacts generated from approved change events and match results.
- Calendar export for verified fixed deadlines.
- Server-rendered Open Graph cards for listings and radar summaries.

## Implementation tasks

1. Prototype save, radar, comparison tray, and share flows without accounts.
2. Define safe share payload and expiration/version policy.
3. Add calendar export and deadline reminders.
4. Select one initial delivery channel, preferably email digest.
5. Build subscription consent, verification, frequency, pause, and unsubscribe.
6. Implement outbox/idempotency and delivery observability.
7. Generate evidence-linked weekly briefings from approved events.
8. Add share cards and counselor collection links.
9. Add privacy-preserving aggregate funnel analytics.
10. Test notification relevance, frequency, and comprehension with users.

## Dependencies

- Phase 1 reliable event stream.
- Phase 3 transparent matching for personalized briefings.
- Privacy policy, retention policy, and delivery provider review.
- Product analytics event dictionary.

## Acceptance criteria

- Users can save, remove, and export opportunities without an account.
- Shared links do not contain sensitive or hidden profile data.
- Every notification maps to one approved event and has an idempotency key.
- Unsubscribe and pause take effect immediately.
- Briefing items link to source evidence and official next steps.
- No notification is sent for a hidden, retired, closed, or unverified material
  change.
- All share and notification flows pass accessibility review.

## Testing strategy

- Local-storage migration and browser compatibility tests.
- Share-token tampering and privacy tests.
- Notification idempotency, batching, retry, and unsubscribe integration tests.
- Email/link rendering tests.
- Calendar timezone and deadline boundary tests.
- End-to-end briefing-to-application flow.
- Abuse, enumeration, and rate-limit tests.

## Success metrics

- Save/share/calendar action rate.
- Weekly returning seeker rate.
- Briefing open-to-detail and detail-to-official-handoff rates.
- Notification unsubscribe and complaint rates below agreed guardrails.
- Percentage of alerts delivered before the relevant deadline window.
- Counselor/provider referral traffic that completes a qualified handoff.

---

# Phase 5: Production Readiness

## Outcome

Opportunity Map operates as a secure, observable, accessible, maintainable public
service with clear ownership and recovery procedures.

## Requirements

- CI gates type checking, lint, tests, migrations, build, accessibility, and
  performance.
- Staging and production have documented configuration and separate secrets.
- Database backups, restore drills, and migration rollback procedures exist.
- Error, job, connector, notification, and model observability exists.
- Security review covers RLS, auth, SSRF, source content, prompt injection,
  secrets, rate limits, and dependency risk.
- WCAG 2.2 AA and mobile performance targets are release gates.
- Product operations have named owners, SLAs, and incident procedures.

## Technical design

- GitHub Actions for deterministic quality checks.
- Preview/staging deployments with test data.
- Structured logs and correlation IDs across source runs and publication events.
- Error tracking and uptime monitoring.
- Database migration dry-run and backup verification jobs.
- SLO dashboards for public availability, source freshness, curator backlog,
  job success, and notification delivery.
- Feature flags and kill switches for maps, AI, and outbound messaging.

## Implementation tasks

1. Add CI workflow with dependency caching and required checks.
2. Add Playwright, axe, Lighthouse CI, and critical user-flow tests.
3. Create `docs/deployment.md`, operations runbook, incident process, and data
   retention policy.
4. Configure staging/production Supabase and Vercel environments.
5. Add error tracking, structured logging, dashboards, and alerts.
6. Test backups, restore, migration rollback, and feature-flag rollback.
7. Run security and privacy review.
8. Run five-person usability test and remediate failures.
9. Complete load/performance tests at expected and 10x traffic.
10. Conduct launch readiness review against PRD criteria.

## Dependencies

- Stable schemas and flows from earlier phases.
- Production accounts, domains, secrets, and ownership.
- Accessibility, security, privacy, and user-research capacity.

## Acceptance criteria

- All required CI checks pass on the release commit.
- No critical/serious automated accessibility violations; manual keyboard and
  assistive-technology walkthrough passes.
- Mobile LCP ≤2.5s and CLS ≤0.1 on agreed routes/profile.
- Backup restore and rollback drills succeed within the recovery objective.
- Public and background-job SLOs have alerts and named responders.
- Five-person task completion meets PRD thresholds.
- Production curator, cron, source adapters, notification sender, and model
  credentials are least-privilege and documented.
- Data Sources and Limitations, privacy, correction, and contact surfaces are
  complete.

## Testing strategy

- Full unit, property, integration, E2E, accessibility, performance, visual,
  security, and migration suites.
- Production smoke tests with non-destructive fixtures.
- Chaos/failure tests for connector, database, model, tile, and delivery outages.
- Load tests for public reads, map API, brief generation, and source sweeps.
- Manual curator and user acceptance testing.

## Success metrics

- Public availability meets the defined SLO.
- Source-run and notification delivery success meet agreed thresholds.
- Curator queue stays within SLA.
- Zero unresolved critical security or accessibility findings at launch.
- Qualified application handoffs and repeat use meet initial product targets.
- Incident detection and recovery meet the runbook objectives.

---

# First implementation spec

## Recommended spec name

`.kiro/specs/opportunity-intelligence-data-foundation/`

## Why this comes first

This spec unlocks every requested differentiator:

- Dynamic opportunity signals require snapshots and change events.
- Automated discovery requires source adapters and candidate records.
- Deduplication requires candidate identity and review decisions.
- AI extraction requires immutable evidence and evaluation fixtures.
- Notifications and weekly briefings require approved, durable events.
- Honest maps require normalized service areas and verified locations.

Starting with a 3D map or recommendation model would create an impressive shell
around data that is not yet sufficiently actionable.

## Proposed requirements groups

1. Source registry and adapter contract.
2. Safe fetch runs and immutable snapshots.
3. Candidate extraction and shared validation.
4. Field-level change detection and materiality.
5. Duplicate candidate generation and decisions.
6. Curator review, merge, close, retire, and reverify workflows.
7. Publication transaction and audit trail.
8. Reliability, security, observability, and retention.
9. Migration compatibility with current `entries` reads.

## Explicit non-goals

- No open-web crawler.
- No autonomous publication.
- No user-facing AI recommendations.
- No notification delivery.
- No MapLibre migration.
- No MongoDB, Svelte, or framework rewrite.
- No Three.js scene.

## Spec completion gate

The spec is ready for implementation only when:

- Requirements use testable SHALL statements.
- The design includes schema, state transitions, trust boundaries, failure
  behavior, migration/backfill, and rollback.
- Every task traces to requirements and defines acceptance tests.
- A curator has approved the review workflow.
- At least three representative source fixtures exist.

# Five highest-value improvements

1. Source snapshots and field-level change review.
2. V1-aligned verified inventory and structured data model.
3. Complete curator lifecycle and duplicate workflows.
4. PostGIS plus accessible MapLibre 2.5D NYC exploration.
5. Transparent radar, deadline signals, and weekly briefing.
