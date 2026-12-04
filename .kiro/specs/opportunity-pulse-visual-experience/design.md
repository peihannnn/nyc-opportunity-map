# Opportunity Pulse Visual Experience — Design

## 1. Information architecture

```text
Homepage
├── decision hero
├── approved Opportunity Pulse
├── actionable opportunity cards
├── Living NYC preview + equivalent list
└── evidence and limitations

Directory -> Listing detail -> Official application/enrollment
Map <-> synchronized directory filters/list
```

The current directory remains the authoritative browsing surface. Pulse adds
time and change context; the map adds spatial context. Neither becomes a ranking.

## 2. Component model

- `OpportunityPulse`: server-rendered approved event collection and empty state.
- `ChangeEventCard`: event label, concise diff, evidence, source, Entry link.
- `OpportunityCard`: stable decision-fact order and official next-step action.
- `MapShell`: loading/error/unsupported boundary and optional mobile activation.
- `LivingMap`: client-only map rendering, layers, selection, viewport state.
- `OpportunityList`: semantic equivalent of currently visible map results.
- `DemoDataBanner`: persistent prototype marker, never dismissible in demos.

Components receive already-public projections; they do not fetch private
snapshots, candidate evidence, or reviewer details.

## 3. Homepage composition

Desktop uses an asymmetric editorial grid with strong NYC signal accents and
warm paper background. Mobile uses a single decision-first column. The hero has
two explicit intent actions and a short evidence promise. Pulse is horizontally
scrollable only if all cards remain keyboard reachable and snapping does not
trap input; otherwise use a responsive grid.

## 4. Card states

Cards support open, rolling, upcoming, closing soon, and not confirmed. Closed
cards are absent from default public results. Loading uses structural skeletons
without fake text. Error states retain navigation and a retry. Empty states say
why nothing is shown and offer a recovery action.

Change cards show field-level before/after only when both values are safe and
useful. They never expose internal review notes or long copyrighted excerpts.

## 5. Map architecture

The proof of concept isolates map-engine code behind a small interface so the
existing Leaflet map remains deployable:

```ts
interface OpportunityMapEngine {
  setData(features: PublicMapFeature[]): void;
  setFilters(filters: PublicFilters): void;
  select(id: string | null): void;
  destroy(): void;
}
```

MapLibre POC uses a licensed style, proper attribution, clustered verified
points, accessible external controls, and optional building extrusion. Filter
state stays in the URL and is owned outside the map engine. The semantic list is
rendered from the same filtered data, not derived from visible DOM markers.

## 6. Layers and encoding

- Point shape/text label: paid work vs free training.
- Badge and point outline: open, rolling, upcoming, closing soon.
- Recency halo/pattern: approved newly verified/materially changed event.
- Borough boundary: neutral selection only.
- Buildings: fixed neutral extrusion at appropriate zoom.

Counts may be displayed as catalog counts with the existing limitation. Density,
color, and height cannot imply access, quality, demand, or need.

## 7. State and URLs

Search, type, age, service area, format, status, and selected borough are
URL-backed. Map viewport may remain transient unless sharing it helps the task.
Opening a detail and returning preserves filters. Browser-local radar preferences
are optional and clearly erasable; no server profile is created.

## 8. Accessibility implementation

- Server-render headings, cards, actions, empty states, and Pulse content.
- Provide skip links to results/map and an announced result count.
- Keep a visible focus ring above map canvas layers.
- Offer map zoom/selection controls as labeled buttons and no keyboard trap.
- Use `aria-live="polite"` only for user-initiated filter/result changes.
- Respect reduced motion in CSS and map camera options.

## 9. Performance design

- Server-render decision content; hydrate only interactive filters and map.
- Dynamically import the map below the fold or after mobile activation.
- Avoid Three.js and duplicate visualization engines.
- Use vector tiles within provider limits, request only needed layers, and cap
  point payloads through server-side public projections.
- Measure route chunks in production build and Lighthouse CI.

## 10. Testing and decision record

- Component tests for event/card states, explicit unknowns, actions, and demo label.
- Interaction tests for filter/list/map synchronization and focus behavior.
- Automated axe plus manual keyboard, screen reader, zoom, forced-color, and
  reduced-motion checks.
- Visual regression at 320, 768, 1280, and 1440px.
- Lighthouse/bundle budgets on production build.
- MapLibre adoption record documents measurements, style/tiles licensing,
  operational cost, regressions, and adopt/retain decision.

## 11. Production data boundary

Production components accept only the public approved-event and Entry projections.
Storybook, screenshots, prototypes, and fixtures use synthetic data bearing the
permanent demo label. A build-time assertion should prevent demo records from
being imported into production routes.
