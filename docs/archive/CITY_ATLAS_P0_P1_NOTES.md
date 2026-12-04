# City Atlas P0/P1 refinement notes

## Live behavior observed before edits

Inspected `/visual-demo/city-atlas` in Chromium at 320, 390, 768, and 1440 CSS pixels. The route loaded with the MapLibre canvas and synthetic-data disclosure.

- At 320 px, the caption starts above the viewport (`y ≈ -43 px`); Pulse, caption, detail, event list, map controls, and timeline occupy overlapping regions.
- At 390 px, the city nav, Pulse, filters, detail, list, map controls, and timeline still overlap. There is no mobile filter drawer or sheet navigation.
- At 768 px, desktop side panels remain active and the timeline narrows to about 118 px, making it unusable.
- At 1440 px, the composition renders, but the large headline and static panels retain their full size during exploration. Event markers are not consistently visible as a selectable map layer.
- State is spread across independent `useState` calls. The timeline uses range-filtered records, while some captions/cards use selected-date records without consistently naming the scope.
- The style emits missing-image warnings for `wood-pattern`; a resolver is not installed. `circle-11` will be checked after the resolver is added.
- A demo registration URL points to `example.org`, which can be mistaken for a usable next step.
- The current density note says concentration is relative and not per km², but does not state the contour cell size, sample threshold, or when a dataset is too small to draw a useful surface.

## Proposed component and state changes

- Add a typed `AtlasViewState` and reducer for city/comparison, industry, date range, selected day, visualization mode, selected event/hotspot, playback, mobile sheet, and filter drawer. Keep map readiness, camera/tile loading, and zoom as renderer state.
- Define `rangeEvents` as the selected city/comparison + industry + 7/30/90-day records. Define `selectedDayEvents` as the selected-day subset. Derive per-period metrics from `rangeEvents`; derive “on selected day” count and map/event selections from `selectedDayEvents` when a day is selected. Label each metric’s scope.
- Keep timeline bars based on `rangeEvents`. A day selection narrows markers, contours, event list, Pulse, and event detail consistently. Reset restores the full range.
- Add an accessible compact mobile header, filter drawer, and one bottom-sheet tab surface for Pulse, Results, and Details. Use the same content and reducer actions as desktop; do not duplicate event data.
- Keep the 1440 px editorial map composition. Compact the caption after interaction, keep small event markers above contours, and give the selected event a distinct focus ring and detail panel.
- Add a style-image resolver for only the missing provider-style images; use low-contrast local raster fallbacks and keep MapLibre’s worker configuration unchanged.
- Track camera transitions until MapLibre emits `idle`, with a finite fallback and reduced-motion handling. Show an explicit “loading map details” state while the destination tiles settle.
- Density documentation will name its screen-space cell size, identify the sample-count threshold, and show empty/insufficient-data states. It is relative concentration, not a geographic density measurement.
- Keep every fixture marked synthetic. Replace the fake external registration link with a non-live “Demo only” affordance. Do not add event relationships, real-world claims, or geographic movement.
- Improve Compare by showing each city’s filtered event count, organizer count, and industry mix, with all values marked synthetic and tied to the same range.

## Validation plan captured before implementation

- Capture real before/after screenshots at 320, 390, 768, and 1440 px.
- Exercise New York, San Francisco, Las Vegas, Compare, AI/Finance, each range, selected day, playback, Pulse/list/marker selection, zoom, navigation, and mobile drawer/sheets.
- Check console output for missing style images and runtime errors.
- Run the City Atlas tests, typecheck, scoped lint, and production build.

The plan above was executed against the live local route. The implementation is
in the existing City Atlas route and does not alter production records or add
any fixture relationships.

## Implemented and verified

- Centralized city/comparison, industry, 7/30/90-day range, selected day, map
  mode, event/hotspot selection, playback, and mobile sheet/filter state in the
  `AtlasViewState` reducer. Map initialization, zoom, and loading remain map
  renderer state.
- Range metrics are labeled as range totals; selected-day counts are labeled
  “on selected date.” Timeline bars use the full filtered range, while map
  event points, contours, Pulse, results, and event details use the selected
  day when one is active. Compare resets the selected day and uses one filtered
  range for city bubbles and rows, which also show organizer counts and
  industry mix.
- At 320, 390, and 768 px the page uses a compact header/city strip, filter
  drawer, and one active bottom sheet (Pulse, Results, or Event details). At
  1440 px the existing editorial panels remain; the caption compacts after
  interaction and no longer touches Pulse. Desktop map controls sit above the
  detail panel. Automated rectangle checks found no panel overlap or horizontal
  overflow at all four tested widths.
- Registered subtle local image fallbacks for the two missing OpenFreeMap
  style images (`wood-pattern` and `circle-11`), without changing MapLibre’s
  worker configuration. Event points are native, selectable MapLibre circle
  features above density contours. City/date/industry updates replace their
  GeoJSON from the same selected-day records as the other views.
- Camera transitions show a settling state and a finite partial-load state if
  the map does not reach `idle` promptly. The existing map-level timeout,
  error message, and retry action remain available.
- Density now reports its screen-space cell size in pixels, contour thresholds,
  and three-record minimum. Fewer than three matching records produces an
  explicit insufficient-sample message while keeping individual event points.
- Removed the fake `example.org` source/registration URLs. Synthetic source URLs
  are null, and the event detail says registration is unavailable. Existing
  explicit demo relationships remain labeled synthetic; no new relationships
  were added.

### Verification evidence

- `npm run typecheck`: passed.
- `npm run lint`: passed with 0 errors and 1,149 warnings, all from the
  minified MapLibre worker distributed under `public/`.
- `npm run build`: passed. Next.js reports its existing workspace-root
  warning because another `package-lock.json` exists at the home folder (`~`).
- `npm test -- --run app/visual-demo/city-atlas`: 13 tests passed across 3
  files, including reducer transitions, playback preservation, local-date
  filtering, and activity layer contracts.
- Headless Chromium against `http://127.0.0.1:3005/visual-demo/city-atlas`
  verified New York, San Francisco, Las Vegas, Compare, AI and Finance, 7D,
  30D, 90D, date selection, continuous playback/pause, keyboard date movement,
  reduced-motion preference, map marker selection, list selection, Pulse
  selection, map zoom, and mobile drawer/sheet selection. All passed.
- The map loaded real OpenFreeMap/OpenStreetMap geography. The two missing
  style-image warnings and MapLibre layer errors were absent after the fix.
  Headless Chromium emitted only WebGL driver `ReadPixels` performance
  warnings; no page exceptions or map console errors remained.

### Screenshots

Actual Chromium screenshots, captured before and after the implementation:

- Before desktop: `/private/tmp/city-atlas-before-desktop.png`
- After desktop, 1440 px: `/private/tmp/city-atlas-after-desktop.png`
- After selected-event desktop state: `/private/tmp/city-atlas-selected-desktop.png`
- Before mobile: `/private/tmp/city-atlas-before-mobile.png`
- After mobile, 390 px: `/private/tmp/city-atlas-after-mobile.png`
- After 320 px: `/private/tmp/city-atlas-after-320.png`
- After 768 px: `/private/tmp/city-atlas-after-768.png`

### Remaining limitations

- Event listings, organizers, locations, and relationships remain fictional
  demo fixtures, explicitly labeled as synthetic. There are no verified live
  event listings or outbound registration actions.
- The geographic basemap is real but depends on OpenFreeMap tile/style network
  access. When that provider is unreachable or slow, the route displays the
  loading/partial or retry state; this implementation does not cache tiles.
- The captured run loaded the basemap successfully; no tile request failures or
  CSP errors appeared in the browser console.
- Headless Chromium reports driver-level WebGL readback stalls in this
  environment. The basemap and interaction checks completed despite those
  performance warnings.
