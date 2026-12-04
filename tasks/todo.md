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

## Before going public

- [ ] Full secret scan of git history (gitleaks or similar)
- [x] GitHub URL in `app/product/page.tsx` verified: matches `origin` (peihannnn/nyc-opportunity-map), no change needed
- [ ] Decide: keep `/product` page or replace with case study
- [ ] Deploy, add live URL + 2-3 screenshots + short GIF to README
- [ ] Finish `docs/CASE_STUDY_OUTLINE.md` with real eval numbers
- [ ] Decide whether `tasks/AGENT_BRIEFS.md` and `.kiro/specs/` stay public
- [ ] Trim `data/seed.dev.json` role: test-only once real ingested data is the demo

## Review

Ran 2026-12-04: format:check, typecheck, lint, build pass; 308 unit/property tests pass (34 files). Not run: db:migration:smoke, test:db (need local Supabase), remote CI, secret scan, accessibility checks.
