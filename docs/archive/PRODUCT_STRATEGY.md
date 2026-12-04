# Product Strategy: NYC Opportunity Intelligence

## Vision

Transform Opportunity Map from a broad, mostly static program directory into a
trusted opportunity intelligence platform that helps a young New Yorker answer:

> What credible paid work or free training can I act on now, what changed, why
> might it fit me, and what is the official next step?

The product should become visually memorable and operationally useful without
becoming a surveillance product, an eligibility decision engine, or a decorative
3D map.

## 1. Target users

### Primary user: opportunity seeker

An NYC resident ages 16–24 seeking paid work or free career training.

Typical context:

- Uses a phone and has limited time.
- Does not know which agency, nonprofit, library, school, employer, or training
  provider to search.
- Needs to compare eligibility, schedule, location, compensation, and deadline.
- May not want to create an account or disclose sensitive information.
- Needs a credible official application path, not another collection of links.

### Secondary user: curator

A trusted operator who discovers sources, reviews candidate records, validates
facts, resolves duplicates, publishes changes, closes listings, and handles
health warnings.

The curator is not back-office overhead. The curator is part of the product's
trust model.

### Tertiary users

- Counselors, librarians, teachers, and workforce staff sharing opportunities.
- Providers correcting or clarifying their own program information.
- Researchers or funders understanding catalog coverage, with explicit limits.

Tertiary workflows must not distort the primary find–compare–act experience.

## 2. User jobs and desired outcomes

| User      | Job to be done                                       | Desired outcome                                                 |
| --------- | ---------------------------------------------------- | --------------------------------------------------------------- |
| Seeker    | Find credible options without knowing provider names | At least two relevant, actionable listings                      |
| Seeker    | Decide whether an option is realistic                | Clear status, eligibility, schedule, format, pay/cost, deadline |
| Seeker    | Avoid missing an opening or deadline                 | Timely, opt-in signal with official evidence                    |
| Seeker    | Remember or share options                            | Private local radar or shareable filtered view                  |
| Curator   | Find new or changed opportunities                    | Prioritized candidate/change queue                              |
| Curator   | Publish reliable facts efficiently                   | Evidence-linked extraction and validation                       |
| Curator   | Prevent stale or duplicated records                  | Snapshot history, duplicate groups, lifecycle controls          |
| Counselor | Send a useful shortlist                              | Shareable collection that preserves sources and dates           |

## 3. Positioning

### Category

Opportunity Intelligence Platform.

### Positioning statement

For young New Yorkers seeking paid work or free career training, Opportunity Map
is a privacy-first intelligence platform that turns fragmented provider
information into verified, actionable opportunity signals. Unlike a general job
board or resource directory, it shows what is open, what changed, what is not
confirmed, and where to take the official next step.

### Product promise

In one mobile-friendly session, a user can:

1. Find credible paid work or free training.
2. Understand whether the opportunity appears relevant.
3. Compare practical commitments.
4. See the source and verification state.
5. Reach the official application or enrollment step.

## 4. Product methodology

The product operating model is:

```text
SOURCE -> EVIDENCE -> SIGNAL -> DECISION -> ACTION -> FEEDBACK
```

### Source

Monitor a bounded registry of official provider and public-sector sources.

### Evidence

Store immutable source snapshots, fetch metadata, and the exact passages that
support candidate facts.

### Signal

Identify material changes: applications opened, deadline changed, stipend
confirmed, format changed, source broken, or listing closed.

### Decision

Help users determine relevance with explicit filters and transparent matching.
Help curators approve, reject, merge, or investigate candidates.

### Action

Send users to the exact official next step. Support calendar export, sharing,
and opt-in notifications.

### Feedback

Measure handoffs, corrections, stale rates, and review time. Use this evidence to
improve source coverage and workflow—not to create an opaque opportunity score.

## 5. Core experience

### Seeker workflow

```text
Choose paid work or free training
  -> set minimal preferences
    -> scan actionable cards
      -> open two or more details
        -> compare practical requirements
          -> save/share or apply
            -> optionally follow deadlines/changes
```

Minimal preferences should include age, NYC service area, delivery format,
schedule constraints, and application status. Sensitive traits should not be
requested unless an explicit later use case has a clear benefit and consent
model.

### Curator workflow

```text
New source result or changed snapshot
  -> candidate extraction
    -> validation and duplicate suggestions
      -> side-by-side evidence review
        -> approve / edit / reject / merge
          -> publish event
            -> update public listing and eligible briefings
```

### Provider correction workflow

```text
Provider opens source record
  -> submits correction with official evidence
    -> curator review
      -> publish or reject with decision log
```

Providers should not receive direct publish access in the early product.

## 6. Visual attractiveness strategy

Visual differentiation should make the intelligence easier to understand. Every
visual element needs a user question.

### A. Interactive 2.5D / 3D NYC map

**User question:** Where can I participate, and which opportunities serve my
area?

Recommended experience:

- MapLibre vector basemap with an NYC-specific visual style.
- Pitched 2.5D buildings at neighborhood zoom, not a global globe.
- Separate encodings for attendance location and service eligibility.
- Time horizon control: open now, opening soon, closing soon.
- Opportunity points or clusters with a synchronized result drawer.
- Camera transitions that respect reduced-motion preferences.
- “Visuals Lite” mode with a flat map, fewer effects, and static lists.
- Persistent accessible list/table and filters outside the canvas.

Do not begin with Three.js landmarks. The differentiated value is actionable
spatial data, not model complexity.

### B. Dynamic opportunity signals

**User question:** What changed since I last looked?

Signal types:

- Applications opened.
- Deadline added or moved.
- Compensation confirmed or changed.
- Delivery format changed.
- New source verified.
- Opportunity closed.
- Direct application link changed or broke.

Each signal should include time, source, prior value, current value, and
verification state.

### C. Real-time data visualization

**User question:** What is current enough to trust?

The product should use “live” only for feeds that genuinely update live. Most
opportunity data is better described as **change-aware** or **recently
verified**. Show:

- Last source check.
- Last human verification.
- Latest material change.
- Next deadline.
- Connector health.

Curator job progress can update in real time; public facts should update after
approval.

### D. Geographic heatmaps

**User question:** Where are cataloged opportunities serving the preferences I
selected?

Guardrails:

- Require a minimum data threshold before rendering density.
- Label the layer “cataloged opportunities,” not “opportunity access.”
- Distinguish service area from office location.
- Offer raw counts and a table.
- Never create a borough quality or need score from catalog density.
- Prefer grids/hexagons with disclosed aggregation rules over blurred heat that
  implies false precision.

### E. Intelligence dashboard

Two dashboards serve different users:

1. **Public opportunity pulse:** newly verified, opening soon, closing soon, and
   recently changed opportunities.
2. **Curator operations:** source health, candidates, duplicate groups, changes
   awaiting approval, stale records, review SLA, and connector runs.

Do not merge these into one complex dashboard.

### F. Shareable personalized opportunity radar

**User question:** What should I watch?

V1 radar should be browser-local and URL-shareable:

- Paid work or free training.
- Age and service area.
- Preferred format and schedule.
- Selected opportunity IDs.
- Closing-soon window.

The shared artifact should avoid exposing sensitive data in the URL. An account
becomes necessary only for cross-device persistence or outbound alerts, and must
be an explicit opt-in.

## 7. Practical user value strategy

### A. Automated opportunity discovery

Build source-specific adapters for a bounded set of official sources. Each
adapter returns a common result:

```text
source id
fetch time
canonical URL
raw content reference
content fingerprint
discovered candidate URLs
fetch status
```

Start with three to five high-yield source families. Do not begin with open web
crawling.

### B. Source verification

Extend URL health into content verification:

- Source and direct-application URL checks.
- Immutable source snapshots.
- Field-to-evidence links.
- Human verification timestamp separate from automated fetch time.
- Explicit statuses for blocked, rate-limited, changed, broken, and needs review.

### C. Deduplication

Use a layered approach:

1. Canonical URL and normalized provider/title keys.
2. Exact/fuzzy structured-field comparison.
3. Embedding similarity as a candidate generator.
4. Curator decision: same opportunity, related opportunity, new cycle, or
   distinct record.

Never merge automatically based only on semantic similarity.

### D. Personalized recommendations

Recommendations should begin as transparent matching, not collaborative
profiling.

Hard constraints:

- Open/rolling/upcoming status.
- Age/service-area eligibility.
- Paid work versus free training.
- Delivery and schedule compatibility.

Soft ranking signals:

- Keyword and semantic interest match.
- Preferred industry or skill.
- Deadline urgency.
- Recently verified information.

Every recommendation should show “Why this matches” and “What is not
confirmed.” The product must not state that the user qualifies.

### E. Deadline notifications

Alert types:

- Applications opened.
- Deadline in 14, 7, or 2 days.
- Material fact changed.
- Opportunity closed.

Controls:

- Explicit opt-in.
- Per-opportunity or radar-level subscription.
- Digest by default; urgent alerts only for deadlines.
- Frequency controls and one-click unsubscribe.
- Idempotency key so the same change is not sent repeatedly.

### F. Opportunity graph

The graph is a data model, not initially a visual network diagram.

Nodes:

- Opportunity
- Provider
- Application cycle
- Source
- Location/service area
- Skill or industry
- Credential
- Eligibility rule

Edges:

- offered by
- documented by
- available in
- requires
- develops skill
- leads to credential
- same program as / new cycle of
- related opportunity

The graph enables related options and pathways while retaining relational
traceability. PostgreSQL tables are sufficient; a graph database is not needed
until graph traversal becomes a demonstrated bottleneck.

### G. Weekly intelligence briefing

The briefing should be generated only from approved change events and published
listings. A useful structure:

1. Newly open opportunities.
2. Deadlines in the next two weeks.
3. Material updates to followed opportunities.
4. New paid-work or free-training options matching the radar.
5. Items removed or awaiting reconfirmation.

Every item links to a listing, the official next step, and source evidence.

## 8. AI product principles

1. **Evidence before generation.** AI output must cite a stored source snapshot.
2. **Candidate before publication.** AI never writes directly to public facts.
3. **Deterministic rules first.** Status, deadline arithmetic, visibility, and
   eligibility bounds remain code and database rules.
4. **Explain recommendations.** Show matched constraints and uncertainties.
5. **Minimize personal data.** Prefer browser-local preferences.
6. **Evaluate before release.** Maintain labeled extraction, duplicate, and
   matching fixtures.
7. **Graceful fallback.** Discovery, filtering, and official links must work when
   the model is unavailable.
8. **Treat source text as untrusted.** Provider pages can contain prompt
   injection or misleading instructions.

## 9. Product metrics

### North-star metric

**Verified application handoffs per weekly active seeker**: the number of unique
official apply/enroll actions reached from a listing verified within the product
freshness standard.

This combines usefulness and trust better than page views.

### Funnel metrics

- Intent selected.
- Relevant result set reached.
- Detail opened.
- Two or more opportunities evaluated.
- Saved/shared/calendar action.
- Official next-step handoff.
- Return visit or briefing engagement.

### Supply and trust metrics

- Actionable listings published.
- Percentage with confirmed status, deadline state, schedule, format,
  compensation, and direct next step.
- Median days since human verification.
- Source and apply-link health rate.
- Candidate-to-publication time.
- Duplicate precision and curator override rate.
- Material-change detection recall on labeled fixtures.

### Guardrail metrics

- Incorrect eligibility claims.
- Unsupported AI-extracted fields published.
- Notification unsubscribe and complaint rates.
- Accessibility violations.
- Mobile map failure and visuals-lite usage.
- Percentage of recommendations with a complete explanation.

## 10. Product scope decisions

### Build now

- Reliable, actionable inventory.
- Source snapshots and change events.
- Curator review and lifecycle workflows.
- Visual identity and MapLibre map after spatial data is ready.
- Transparent matching and local radar.

### Build later

- Opt-in accounts and alerts.
- LLM-generated weekly briefings.
- deck.gl analytical layers.
- Provider correction portal.
- Multilingual support after English usability succeeds.

### Do not build without new evidence

- A full open-web crawler.
- Autonomous publishing agents.
- Composite opportunity scores.
- Borough quality rankings.
- Social feed or gamification.
- A framework or database rewrite.
- A custom Three.js city merely for visual novelty.

## 11. Five highest-value improvements

1. **Source snapshots and field-level change review**  
   Converts a static directory into a change-aware intelligence system and
   creates the evidence base for alerts and briefings.

2. **Verified release inventory and re-baselined V1 taxonomy**  
   Aligns the data model and landing flow to paid work/free training, age,
   service area, format, schedule, status, and direct action.

3. **Curator candidate, duplicate, stale, and retire workflows**  
   Makes reliability operational rather than dependent on code changes.

4. **PostGIS + MapLibre 2.5D NYC experience**  
   Creates a differentiated visual product once location and service-area data
   are trustworthy.

5. **Transparent radar, deadline signals, and weekly briefing**  
   Creates repeat user value without immediately requiring sensitive profiles.

## 12. First implementation spec recommendation

Create a new requirements-first Kiro spec named:

`opportunity-intelligence-data-foundation`

Its first release should implement source registry records, immutable snapshots,
field-level change events, duplicate candidate groups, and a curator review
queue. It should explicitly exclude autonomous publishing, user-facing
recommendations, notifications, MapLibre migration, and open-web crawling.

This spec creates the prerequisite for every credible AI, briefing, and dynamic
visualization feature in the strategy.
