# Competitive Analysis: Crucix and Opportunity Intelligence

**Reference reviewed:** [calesthio/Crucix](https://github.com/calesthio/Crucix)  
**Review date:** November 30, 2026  
**Purpose:** Identify transferable product and architecture patterns without
copying code, visual identity, or domain assumptions.

## Executive conclusion

Crucix proves that fragmented public data becomes more valuable when a product
turns it into a continuously updated signal system rather than a static catalog.
Its strongest ideas are not its dark “Jarvis” aesthetic. They are its modular
source adapters, parallel failure isolation, change detection, memory, alert
tiers, graceful LLM fallback, and immediately legible sense of motion.

Opportunity Map should adapt those patterns into a civic product with a
different promise:

> Crucix helps people understand what changed in the world. Opportunity Map
> should help a young New Yorker understand what changed for them—and what they
> can do next.

The distinctive identity should be **Opportunity Intelligence for NYC**:
credible, local, action-oriented, calm, and transparent. It should feel alive
because deadlines, openings, and verified changes are visible, not because the
interface imitates a command center.

## 1. Crucix: verified product positioning

Crucix positions itself as a personal intelligence agent that watches many
open-data sources and notifies the user when something meaningful changes. Its
repository describes 27 sources queried in parallel, a 15-minute sweep,
cross-source synthesis, a self-contained dashboard, optional LLM analysis, and
Telegram/Discord alerts. It is intended for researchers, journalists, traders,
OSINT analysts, and curious users who want one view of scattered public data.

The positioning has five strong elements:

1. **A clear enemy:** valuable information is scattered across sources.
2. **A strong transformation:** raw feeds become a unified intelligence layer.
3. **A sense of agency:** the product watches while the user is away.
4. **A clear output:** changes, alerts, and briefings rather than a list of links.
5. **Low setup friction:** it can run locally, and many sources work without
   credentials.

Source: [Crucix README](https://github.com/calesthio/Crucix#why-this-exists).

## 2. Visual differentiation

### Verified Crucix patterns

- A self-contained dark “Jarvis-style” HUD.
- A 3D WebGL globe plus flat-map mode.
- Multiple marker types and animated flight arcs.
- Live tickers, risk gauges, deltas, and cross-source panels.
- A `VISUALS FULL` / `VISUALS LITE` mode that disables expensive effects and
  starts mobile users in a lower-cost map view.
- Persistent user preference for the rendering mode.

Source: [Crucix live-dashboard description](https://github.com/calesthio/Crucix#live-dashboard).

### Why it works

The interface communicates three things immediately: breadth, recency, and
motion. Even before reading a specific signal, the user understands that the
system is monitoring a changing environment.

### What Opportunity Map should adapt

- A strong, recognizable spatial canvas.
- A visible “what changed” layer.
- Time-based filtering and deadline horizons.
- A performance-aware visual mode.
- Small status signals that make the product feel maintained.
- A dashboard composition where each panel answers a real decision question.

### What Opportunity Map should not copy

- A militarized or speculative command-center aesthetic.
- Decorative urgency, scanlines, blinking rings, or constant animation.
- A global globe as the primary view for a city-specific task.
- Risk gauges or confidence scores without a defensible model.
- Color-only severity encodings.

The intended emotional tone is **calm momentum**, not crisis monitoring.

## 3. Technical architecture comparison

| Dimension          | Crucix                                       | Opportunity Map today                             | Recommended adaptation                                       |
| ------------------ | -------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------ |
| Application server | Express / Node ESM                           | Next.js App Router                                | Keep Next.js; add background jobs only when needed           |
| Source model       | 27 standalone source modules                 | Manual JSON + curator form                        | Add standalone source adapters with a shared result contract |
| Orchestration      | Parallel sweeps with `Promise.allSettled()`  | Weekly bounded health sweep                       | Extend the existing failure-isolated sweep pattern           |
| Refresh            | Every 15 minutes                             | Weekly source health; manual content verification | Use source-appropriate cadences, not fake real time          |
| Current state      | Synthesized latest run                       | Current `entries` row                             | Keep published state but add snapshots and events            |
| Memory             | Hot recent runs + daily cold archives        | Latest health fields only                         | Add immutable snapshots and change-event history             |
| Delta engine       | Semantic dedupe, thresholds, severity        | No content delta                                  | Compare normalized fields and source fingerprints            |
| LLM                | Optional provider abstraction; rule fallback | None                                              | Bounded extraction/summarization with deterministic fallback |
| Delivery           | SSE, Telegram, Discord                       | Web pages only                                    | Begin with web briefing and opt-in email/calendar            |
| Visualization      | Globe, map, gauges, tickers                  | Leaflet markers, Recharts counts                  | MapLibre 2.5D NYC plus evidence-based layers                 |
| Storage            | Local JSON run files                         | Supabase PostgreSQL                               | Keep Postgres; use events, JSONB, PostGIS, pgvector          |
| Access model       | Local-first intelligence terminal            | Public directory + curator                        | Preserve privacy-first public access                         |

Crucix describes a deliberately minimal architecture: Express as the primary
runtime dependency, standalone source modules, raw-fetch LLM provider adapters,
an explicit delta engine, alert modules, and filesystem memory. Its design
principles include parallel execution, graceful degradation, independently
testable sources, and a dashboard that can run without the live server.

Source: [Crucix architecture](https://github.com/calesthio/Crucix#architecture).

## 4. Practical user value

### Crucix value loop

```text
connect sources
  -> sweep
    -> synthesize
      -> compare with prior state
        -> prioritize changes
          -> display / brief / alert
```

The product is useful when the user does not need to reopen 27 source websites
and manually identify what changed.

### Opportunity Map value loop

```text
monitor official opportunity sources
  -> capture evidence
    -> extract candidate facts
      -> compare with prior verified state
        -> curator approves changes
          -> user sees a credible next step
            -> optional deadline/opening alert
```

The critical difference is accountability. Financial or OSINT signals can be
presented as observations. Opportunity data affects a person's time, application
choices, and perceived eligibility. Automated extraction must therefore remain a
candidate until reviewed.

## 5. Growth mechanisms

### Crucix mechanisms

- A visually distinctive live demo creates immediate curiosity.
- The dashboard is screenshot- and video-friendly.
- Local-first setup appeals to technical communities.
- Many source integrations create a compounding “more signals” story.
- Bots bring the product into existing daily communication channels.
- Open source distribution and a strong repository README support sharing.
- The repository's AGPL-3.0 license encourages reciprocal open-source use while
  requiring care around code reuse.

### Ethical Opportunity Map mechanisms

1. **Shareable Opportunity Radar**  
   A URL or image summarizing selected boroughs, age range, format, and intent,
   without exposing sensitive traits.

2. **Opportunity change cards**  
   “Applications opened,” “deadline changed,” or “stipend confirmed” cards that
   link to evidence and the official next step.

3. **Weekly NYC Opportunity Briefing**  
   A concise digest of newly verified and closing-soon opportunities based on
   explicit preferences.

4. **Calendar and deadline sharing**  
   Add a verified deadline to a calendar or share a listing with a counselor,
   friend, or family member.

5. **Provider and counselor feedback loop**  
   A correction link and source-evidence view make it easy to report changes,
   increasing data quality rather than merely traffic.

6. **Public methodology and changelog**  
   Show how many records were verified, changed, opened, closed, or corrected.
   This creates credibility without publishing vanity rankings.

7. **Embeddable opportunity collections**  
   Schools, libraries, and youth organizations can share a filtered collection
   while the canonical data remains in Opportunity Map.

Growth should be measured through qualified application handoffs, saved/share
actions, returning briefing readers, and provider corrections—not raw map views.

## 6. Relevant Crucix features and adaptations

| Crucix feature                | Underlying need                          | Opportunity Map adaptation                               | Priority |
| ----------------------------- | ---------------------------------------- | -------------------------------------------------------- | -------- |
| Standalone source modules     | Scale heterogeneous integrations         | Source adapters with normalized candidate output         | P0       |
| Parallel sweeps               | Reduce refresh time and isolate failures | Bounded scheduled discovery and verification jobs        | P0       |
| Sweep delta                   | Make change visible                      | Field-level opportunity change events                    | P0       |
| Hot/cold memory               | Compare current and historical state     | Immutable source snapshots and event history             | P0       |
| Semantic dedupe               | Reduce repeated alerts                   | Duplicate candidate groups with curator decisions        | P1       |
| Graceful missing-key behavior | Avoid total-system failure               | Connector health and partial-run summaries               | P1       |
| Rule-based LLM fallback       | Preserve core utility                    | Deterministic parsing/validation when AI is unavailable  | P1       |
| Multi-tier alerts             | Match urgency to the signal              | Closing soon, applications opened, material change       | P2       |
| `/brief`                      | Compact intelligence on demand           | Weekly opportunity briefing and personal radar           | P2       |
| SSE updates                   | Push current sweep state                 | Curator job progress; public updates only when justified | P2       |
| Visuals Lite                  | Mobile performance                       | Reduced-motion, flat-map, lower-GPU experience           | P1       |
| 3D globe                      | Convey global scope                      | 2.5D NYC city canvas, not a globe                        | P1       |

## 7. Product identity recommendation

### Category

**Opportunity Intelligence Platform** rather than “resource directory” or “job
board.”

### Positioning

> Opportunity Map turns fragmented NYC work and training information into
> verified, actionable opportunity signals—so young New Yorkers can see what is
> open, what changed, what fits, and what to do next.

### Product pillars

1. **Actionable:** Status, deadline, schedule, format, compensation, and direct
   next step are treated as first-class facts.
2. **Evidence-backed:** Every important fact links to an official source and a
   verification event.
3. **Change-aware:** The product highlights openings, closings, corrections, and
   approaching deadlines.
4. **Personal without profiling:** Matching uses explicit, minimal preferences;
   it does not infer sensitive traits.
5. **Spatially expressive, statistically honest:** The map is compelling but
   never claims that catalog density equals real opportunity availability.

### Visual language

- Deep navy and electric blue can remain, but pair them with warm “action” and
  “verified” colors rather than a monochrome terminal look.
- Use NYC grid, transit, neighborhood, and borough forms as visual inspiration.
- Motion should communicate verified changes and deadlines.
- Every animated or 3D view needs a static and accessible equivalent.
- Avoid “AI magic” decoration. Show evidence, source, time, and reasoning.

## 8. License and implementation boundary

Crucix is AGPL-3.0 licensed. Opportunity Map should adapt product and
architecture patterns through original implementation, not copy Crucix source
code or distinctive assets. Any future code-level reuse requires a deliberate
license review and compliance decision.

The existing repository follows the correct approach: it credits architectural
inspiration while implementing its own health-check logic.

## 9. Competitive risks for Opportunity Map

- Becoming visually impressive before the data becomes actionable.
- Calling weekly/manual information “real time.”
- Presenting AI confidence as factual certainty.
- Turning a youth opportunity product into a complex analyst dashboard.
- Sending excessive alerts that train users to ignore the product.
- Creating geographic heatmaps that reflect collection bias rather than actual
  opportunity access.
- Requiring accounts too early and undermining the privacy-first advantage.

## 10. Strategic takeaway

The most defensible differentiation is not “Crucix for jobs.” It is a trustworthy
decision system for a specific high-stakes moment:

> I need paid work or free training in NYC. Show me what I can act on now, why it
> may fit, what changed, and where the official next step is.

That focus should govern every technology and feature decision.
