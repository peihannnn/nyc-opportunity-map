# Opportunity Pulse Visual Experience — Tasks

## Dependency order

### [x] 0. Pass the shared quality gate

- Require the CI baseline from data-foundation Task 0.
- **Acceptance:** current UI passes typecheck, lint, tests, and production build.
- **Verification evidence (2026-11-30):** all named local checks pass; remote
  GitHub Actions status remains unverified until a workflow run completes.

### [x] 1. Encode visual tokens and primitive states

- Add approved colors, typography, spacing, focus, motion and reduced-motion
  tokens without redesigning every route.
- Add primitives for signal labels, explicit unknown values, evidence lines, and
  the non-dismissible demo banner.
- **Acceptance:** WCAG contrast passes; forced colors and reduced motion work;
  production routes cannot import demo records.
- **Depends on:** 0.
- **Verification evidence (2026-11-30):** tokens, focus treatment, forced-color
  behavior, reduced-motion overrides, evidence/unknown primitives, and a
  non-dismissible demo banner are implemented; production code imports no demo
  event array.

### [x] 2. Build Opportunity Pulse components with demo fixtures

- Implement server-friendly Pulse, event card, empty, loading, and error states.
- Use only clearly synthetic fixtures with a persistent `Demo data` label.
- **Acceptance:** all event types and states have component tests; no synthetic
  claim appears without the label; keyboard order is logical at 320px.
- **Depends on:** 1.
- **Verification evidence (2026-11-30):** component tests cover all four event
  types plus ready, empty, loading, error, unknown, and demo-label states.

### [x] 3. Integrate approved public events

- Connect Pulse to the data-foundation public query and add it to the homepage.
- Preserve the decision hero and primary directory actions.
- **Acceptance:** only approved events for visible Entries render; empty state
  is honest; source/evidence date and Entry link are present.
- **Depends on:** Data Foundation Task 7, Visual Task 2.
- **Verification evidence (2026-11-30):** the dynamic homepage reads the public
  approved-event projection and renders an honest empty state with directory
  actions when no event exists.

### [x] 4. Refine opportunity cards and responsive composition

- Apply stable decision-fact order, official next-step hierarchy, responsive
  grids, and explicit unknown states to homepage/directory cards.
- **Acceptance:** paid/free distinction and critical facts are scannable without
  detail navigation; no hover-only action; 320px and 200% zoom pass.
- **Depends on:** 1.
- **Verification evidence (2026-11-30):** homepage and directory cards expose
  paid/free type, status, service area, eligibility, format, deadline,
  schedule, pay/stipend, verification date, and confirmed official next step.
  Automated tests/build pass; live screenshot inspection was unavailable
  because the browser-access host did not start in this environment.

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
