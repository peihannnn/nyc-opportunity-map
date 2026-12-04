# Publish-readiness plan

## Cleanup (done in this session, uncommitted)

- [x] Move superseded planning docs to `docs/archive/` (13 files + README)
- [x] Remove unused Next.js starter SVGs from `public/`
- [x] Add MIT `LICENSE`
- [x] Rewrite `README.md` to match current scope; mark LLM extraction, evals, deployment as not built
- [x] Verify: format:check, typecheck, lint, test, build

## Substance (agents, per tasks/AGENT_BRIEFS.md)

- [x] Brief 5: LLM extraction with evidence quotes (built and unit-tested with a mock model; NOT yet run against the real API)
- [x] Brief 6: eval harness built and unit-tested (25 cases sampled in evals/cases)
- [ ] YOU: hand-label the 25 cases per evals/LABELING_GUIDE.md (~45 min), then `npm run eval:run -- --run`

## Publish path (done 2026-12-04)

- [x] Map schema-v2 Jobs NYC candidates onto public entries (`lib/intelligence/map-to-entry.ts`), reuse `validateCandidate`, publish through the existing curator approval path. 48 of 188 real candidates publishable.
- [ ] DECISION: SBS training is mostly paid; pick a free-training source or add a Low-Cost category
- [x] Curators choose a missing borough at review (recorded as curator evidence); 137 more postings publishable
- [x] Closing a posting marks its public entry Closed (no public event; recorded on the candidate)

## Before going public

- [x] Secret scan of git history: pattern scan clean (gitleaks not installed; not a full scan)
- [x] GitHub URL in `app/product/page.tsx` verified: matches `origin` (peihannnn/nyc-opportunity-map), no change needed
- [ ] Decide: keep `/product` page or replace with case study
- [ ] Deploy, add live URL + 2-3 screenshots + short GIF to README
- [ ] Finish `docs/CASE_STUDY_OUTLINE.md` with real eval numbers
- [ ] Decide whether `tasks/AGENT_BRIEFS.md` and `.kiro/specs/` stay public
- [ ] Trim `data/seed.dev.json` role: test-only once real ingested data is the demo

## Review

Latest run 2026-12-04: format:check, typecheck, lint, build pass; 345 tests pass (36 files; one unrelated DB-timestamp test flaked once and passed on 3 re-runs). Not run: db:migration:smoke, test:db against hosted DB, remote CI, real-API extraction, eval scoring (labels pending), accessibility checks, a deploy.

## Eval scope (2026-12-04)

- [x] Eval scores only labeled fields; minimum set is 3 public fields x 15 Jobs NYC cases (residency now from the official field)
- [x] Local labeling page (`npm run eval:label`)
- [ ] User labels the minimum set (`evals/LABELING_GUIDE.md`, "Minimum set")
- [ ] Run `npm run eval:run -- --run`; report per-field results with n
