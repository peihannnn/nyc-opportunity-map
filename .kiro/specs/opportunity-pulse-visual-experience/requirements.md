# Opportunity Pulse Visual Experience — Requirements

**Status:** Proposed

**Scope:** Opportunity Pulse, visual system, and Living NYC map proof of concept

## R1 — Primary task remains dominant

1. The homepage leads with `Find paid work` and `Find free career training`.
2. Pulse and map content support the find–compare–apply task and do not displace
   search, decision facts, or the official next step.
3. Existing public routes and no-account access remain available.

## R2 — Opportunity Pulse

1. Production Pulse cards render only approved events from the data-foundation
   public query.
2. Supported signals are newly verified, applications opened, deadline changed,
   and closing soon.
3. Cards display listing/provider, changed fact, evidence date, source, and link.
4. Missing approved events produce an honest empty state.
5. Synthetic prototypes show a persistent `Demo data` label in the section and
   each shared/captured view.

## R3 — Opportunity cards

1. Cards distinguish paid work from free training before detail navigation.
2. Stable decision facts include status, pay/free state, age, service area,
   format/schedule, deadline, and verification date.
3. `Not confirmed` is visible and never represented by a blank.
4. The direct official next step is primary when confirmed.

## R4 — NYC visual identity

1. Tokens, typography, color, spacing, radius, and motion follow
   `docs/VISUAL_DIRECTION.md`.
2. Visual signals never imply an opportunity score or borough ranking.
3. Status is not conveyed by color alone and meets WCAG 2.2 AA contrast.

## R5 — Living NYC map

1. Only verified coordinates become opportunity points; no centroid or inferred
   coordinate is allowed.
2. Meaningful layers encode type, application state, and verification/change
   recency, never neighborhood quality or opportunity abundance.
3. 2.5D buildings are context only and encode no product metric.
4. Selection synchronizes an accessible list and retains URL-backed filters.
5. The map is optional on mobile; complete results and actions remain in the list.

## R6 — MapLibre proof of concept

1. The current Leaflet production map remains until a measured proof of concept
   passes accessibility, performance, attribution, maintenance, and behavior gates.
2. The proof of concept may use synthetic geometry only with persistent demo labels.
3. A failed gate results in a documented decision to retain Leaflet.

## R7 — Responsive and accessible behavior

1. The full task works at 320px, 200% zoom, keyboard-only, forced colors, reduced
   motion, and with a screen reader.
2. Touch targets are at least 44 by 44 CSS pixels where applicable.
3. No essential action depends on hover, animation, drag, or map interaction.
4. Map and chart information has an equivalent semantic list/table.
5. Focus is visible and is not stolen by data refresh or map movement.

## R8 — Motion

1. Motion is brief, purposeful, and does not loop indefinitely.
2. Reduced-motion preference disables fly-to, parallax, pulse, animated counters,
   and nonessential transforms.
3. Newly loaded data is announced only when user-initiated and with polite status.

## R9 — Performance

1. Target p75 mobile LCP <= 2.5s, CLS <= 0.1, and INP <= 200ms.
2. Initial JavaScript targets are <= 180KB gzip for non-map routes and <= 300KB
   gzip for the map route.
3. Map code and heavy media are route-split/lazy-loaded.
4. Quality gates include production build, bundle review, Lighthouse, and field
   monitoring when deployed.

## R10 — Privacy and sharing

1. Visual analytics and personalization do not require a public account.
2. A later radar share link contains filters/listing IDs, not sensitive answers
   or identity.
3. No advertising tracker or precise user location is required.

## Acceptance

The production Pulse is evidence-backed; the semantic list completes the user
task without the map; the MapLibre decision is based on measured gates; and the
experience meets responsive, reduced-motion, accessibility, and performance
requirements without changing the product's privacy model.
