# Visual Direction: Opportunity Pulse and Living NYC

**Status:** Proposed

**Constraint:** Production UI uses verified data; synthetic prototypes display a
persistent `Demo data` label.

## Product character

The interface should feel like an NYC public-service signal system: energetic,
specific, legible, and trustworthy. It should not resemble a speculative
trading terminal or imply that visual intensity equals opportunity quality.

## Design tokens

| Token              | Value                              | Use                            |
| ------------------ | ---------------------------------- | ------------------------------ |
| `--ink-950`        | `#101820`                          | Primary text and dark surfaces |
| `--paper-50`       | `#F7F4EC`                          | Warm page background           |
| `--signal-blue`    | `#1769E0`                          | Links and primary actions      |
| `--signal-cyan`    | `#4FD1C5`                          | Verified/new signal accent     |
| `--signal-amber`   | `#F4B740`                          | Deadline attention             |
| `--signal-coral`   | `#EF6A5B`                          | Closing/exception state        |
| `--borough-violet` | `#7656B5`                          | Secondary geographic accent    |
| `--line`           | `#D7D9D4`                          | Borders and separators         |
| `--radius-card`    | `18px`                             | Cards and panels               |
| `--shadow-lift`    | `0 12px 36px rgb(16 24 32 / 0.10)` | Focused elevation only         |

Color is never the only status channel. Every signal includes text and, where
useful, an icon or pattern. Text contrast must meet WCAG 2.2 AA.

## Typography

- Display: a locally hosted, high-character grotesk or the current system stack
  until licensing and performance are confirmed.
- UI/body: `Inter`, `Arial`, or system sans; 16px minimum body text.
- Data: tabular numerals for dates, pay, counts, and times.
- Avoid loading a font from a third-party tracking origin.

Suggested scale: 48/52 desktop and 36/40 mobile display; 32/38 section title;
24/30 card title; 18/28 lead; 16/24 body; 14/20 metadata.

## Opportunity Pulse homepage

1. **Action hero:** `Find paid work` and `Find free career training`; search is
   primary and the map is secondary.
2. **Pulse rail:** approved change-event cards with `Newly verified`,
   `Applications opened`, `Deadline changed`, or `Closing soon` labels.
3. **Decision grid:** open/rolling opportunities showing pay/free, age, format,
   deadline, and official next step.
4. **Living NYC preview:** a compact map paired with the same semantic list.
5. **Trust strip:** number recently verified, evidence policy, and limitations.

If there are no approved events, render a calm empty state rather than fallback
synthetic content.

## Components

### Opportunity card

- Type and application-status labels at the top.
- Title and provider as the strongest text hierarchy.
- Decision facts in a stable order: compensation/cost, age, schedule/format,
  service area, deadline.
- Explicit `Not confirmed` values remain visible.
- Primary action is the official apply/enroll step when available; listing
  detail remains a secondary action.
- Verification date and official source appear without opening an accordion.

### Change-event card

- Event type and human-readable time.
- Before/after values only for fields that materially changed.
- `Verified [date] from [official source]` evidence line.
- No claim of urgency unless a confirmed deadline supports it.

## Living NYC map

### Meaningful layers

- Verified opportunity points only; no borough-centroid placement.
- Application state: open, rolling, upcoming, closing soon.
- Type: paid work or free training.
- Recency: newly verified or materially changed.
- Optional service-area polygons only when the provider explicitly publishes
  that geography.

2.5D buildings are visual context at appropriate zoom, not data. Extrusion
height must never encode opportunity quantity or quality.

### Interaction

- Selecting a point opens a compact decision card and synchronizes the list.
- Filters and selected borough remain URL-backed.
- Keyboard users can operate equivalent controls and list results without
  traversing every map feature.
- `Show map` is optional on small screens; list results load first.
- A reset returns to the full result set without losing search text.

### MapLibre proof-of-concept gate

Adopt MapLibre only if the proof of concept demonstrates:

- accessible list parity and usable keyboard controls;
- acceptable mobile interaction on a representative low/mid-tier device;
- no regression to public data filtering or route behavior;
- documented tile/style licensing and attribution;
- production route JavaScript within the performance budget.

## Responsive layouts

- **320–767px:** single-column list; optional full-screen map sheet; persistent
  filters summary and 44px minimum targets.
- **768–1199px:** list/map toggle or 5/7 split when space allows.
- **1200px+:** 5/7 list-map composition; maximum readable text width remains
  constrained.
- Cards never depend on hover. Long provider names and `Not confirmed` content
  wrap without truncating essential facts.

## Motion and reduced motion

- Use 150–240ms transitions for focus, filter, and card state.
- Pulse animation may mark a newly arrived approved event once, then stops.
- With `prefers-reduced-motion: reduce`, remove map fly-to, parallax, pulsing,
  animated counters, and nonessential transforms.
- Live data updates never steal focus; announce material updates through a
  polite live region only after user initiation.

## Accessibility

- Target WCAG 2.2 AA for the complete find–compare–apply path.
- Maintain semantic headings, landmarks, visible focus, skip navigation, and
  descriptive actions.
- Dates use readable text and machine-readable `time` elements.
- Map, charts, and color encodings have equivalent semantic lists/tables.
- Test at 200% zoom, 320px width, keyboard-only, screen reader, forced colors,
  and reduced motion.

## Performance budget

Measured on production builds for the homepage, directory, detail, and map:

| Budget                            | Target                                              |
| --------------------------------- | --------------------------------------------------- |
| LCP at p75 mobile                 | <= 2.5s                                             |
| CLS at p75                        | <= 0.1                                              |
| INP at p75                        | <= 200ms                                            |
| Initial route JavaScript: non-map | <= 180KB gzip                                       |
| Initial route JavaScript: map     | <= 300KB gzip                                       |
| Hero media                        | <= 180KB, responsive and lazy except true LCP asset |

Budgets are gates, not guarantees; field performance is the final measure.

## Visual non-goals

- No 3D spectacle detached from a user decision.
- No red/green-only meaning, infinite motion, or opaque opportunity score.
- No heatmap interpreted as neighborhood quality, demand, or need.
- No synthetic opportunity presented as real.
