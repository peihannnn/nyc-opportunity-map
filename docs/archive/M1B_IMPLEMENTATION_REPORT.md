# M1-B — Opportunity Pulse Visual Foundation

**Date:** 2026-12-01
**Branch:** `feature/m1-intelligence-pulse` (stacked on `feature/m0-quality-gate`)
**Status:** Implemented and locally verified; visual browser inspection and remote CI pending

## Completed in this implementation

Implemented visual Tasks 1, 2, and 4 plus Task 3 integration. The homepage now
leads with paid-work and free-training actions, explains the evidence/review
workflow, and presents the public Opportunity Pulse. Pulse cards distinguish
new verification, application openings, deadline changes, and closing-soon
signals. No approved events produce an honest empty state.

The design uses ink, paper, teal, blue, amber, and coral tokens; visible focus;
reduced-motion support; forced-color compatibility; clear signal labels; and
explicit “Not confirmed” values. Directory cards surface employment/training
type, status, location, eligibility, format, deadline, schedule, pay/stipend,
verification date, and the official next step when available.

## Demo isolation

`/visual-demo/opportunity-pulse` shows labeled synthetic content in development.
The route returns 404 in production, and synthetic event records are not imported
by the production homepage or public query. All three source fixtures and
component test data carry explicit synthetic labels.

## Files changed

- `app/page.tsx`, `app/globals.css`, `components/directory/EntryCard.tsx`
- `components/pulse/` — event card, Pulse, visual primitives, and component tests
- `app/visual-demo/opportunity-pulse/page.tsx`
- `lib/intelligence/queries.ts` — public approved-event projection consumed by
  homepage
- `.kiro/specs/opportunity-pulse-visual-experience/tasks.md`

## Verification and preview

| Check                  | Result                                                        |
| ---------------------- | ------------------------------------------------------------- |
| `npm run format:check` | Pass                                                          |
| `npm run typecheck`    | Pass                                                          |
| `npm run lint`         | Pass                                                          |
| `npm test`             | Pass: 35 files, 308 tests; includes six Pulse component tests |
| `npm run build`        | Pass                                                          |
| `git diff --check`     | Pass                                                          |

Run `npm run dev`, then visit `http://localhost:3000/` for the production-data
homepage and `http://localhost:3000/visual-demo/opportunity-pulse` for the
development-only synthetic demo. The browser-control host was unavailable during
this run, so no screenshot or manual 320px/zoom inspection could be captured.
Automated rendering, accessibility labels, reduced-motion styles, and the
production build were verified instead.

## Remaining work and next milestone

The MapLibre proof of concept (Visual Task 5), adoption measurements (Task 6),
user testing, and shareable radar remain future work. Existing Leaflet map and
public routes remain intact. Next, complete the curator-led real-source pilot
(Data Tasks 8–9), then assess visual behavior with the five-person usability
test before deciding whether a map proof of concept merits implementation.
Remote CI will be updated after the stacked pull request completes its workflow.
