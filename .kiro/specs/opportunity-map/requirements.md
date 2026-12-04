# Opportunity Map V1 Product Requirements Document

**Status:** Proposed

**Audience:** Product, design, engineering, research, and data curation

**Geography:** New York City

**V1 primary user:** An NYC resident ages 16–24 seeking paid work or free career training

## 2026-11-30 rebaseline

This PRD remains the product and launch contract. Implementation sequencing now
lives in the coordinated data and visual specs:

- `../opportunity-intelligence-data-foundation/`
- `../opportunity-pulse-visual-experience/`

Verified repository status:

| Classification | Requirements |
| --- | --- |
| Completed foundation | Public directory/detail/map/comparison routes; official source and verification display; stateless no-account browsing; curator authentication; create/edit workflow; hidden/retired exclusion; seed/admin validation; weekly URL-health sweep |
| Partial | Actionable fields exist but age, type, service-area and start/duration structures remain incomplete; map has a list alternative but no verified seed coordinates; curator dashboard has health review but not candidate approval, close, retire, or reverification completion |
| Missing | 40-listing launch inventory; decision-oriented V1 filters; immutable source captures; deterministic content change detection; approved change events; CI; automated accessibility/performance gates; five-person usability evidence; production deployment runbook |
| Obsolete or reframed | Broad 30–50 multi-category seed is replaced by 40 actionable paid-work/free-training listings; map and borough comparison remain available but are not V1 launch dependencies; URL reachability is not treated as content verification |

The initial 5–10 listing intelligence pilot validates the operating workflow; it
does not reduce the 40-listing public launch requirement below.

## Product summary

Opportunity Map helps a young New Yorker move from “I need work or training” to
a credible next step. It brings together verified paid-work opportunities and
free career-training programs, explains the information needed to decide whether
an option is worth pursuing, and sends the user to the official application.

V1 is an action-oriented directory, not a general catalog of youth resources and
not a measurement of which borough has the most opportunity.

## The user and their situation

The primary user:

- lives in one of New York City's five boroughs;
- is 16–24 years old;
- is looking for either paid work or career training that costs nothing;
- may be using a phone, may have limited time, and may not know which agency or
  provider to search;
- wants to understand eligibility, timing, location, pay or cost, and the next
  application step without creating an account or disclosing sensitive personal
  information.

The user may be in high school, college, out of school, unemployed, or already
working. Those are useful eligibility facts, but they do not define separate V1
personas.

## Problem

NYC paid-work and free-training opportunities are distributed across agency,
nonprofit, school, library, and employer websites. Important decision details
are inconsistent or buried: age limits, application status, deadline, pay,
schedule, location, duration, and the direct application path.

The current Opportunity Map demonstrates credible sourcing, filtering, maps,
and borough comparisons, but its breadth makes the core action unclear. A user
can discover “programs” without knowing whether they can apply now, whether the
work is paid, whether training is actually free, or what commitment is required.

## Primary user task

> Find at least two credible paid-work or free career-training options that I
> appear eligible for, compare their practical requirements, choose one, and
> reach its official application or enrollment step.

The product should support this task without requiring an account, a resume, or
answers about immigration status, income, race, ethnicity, disability, or other
sensitive characteristics.

## Product promise

In one mobile-friendly session, the user can answer:

1. Is this paid work or free training?
2. Is it open now, rolling, or opening soon?
3. Am I in the stated age range and service area?
4. Where and when does it happen, and how long does it last?
5. What will I earn or what will the training cost?
6. What is the deadline and official next step?
7. When and from which source was this information verified?

## V1 scope

### Included

- A public, mobile-first directory limited to:
  - paid jobs, internships, apprenticeships, fellowships, and paid work
    experiences; and
  - career training that is free to the participant.
- Keyword search and a small set of decision-oriented filters: opportunity type,
  age eligibility, service area, delivery format, and application status.
- Result cards that expose the most important decision facts before a user opens
  a detail page.
- A detail page with eligibility, compensation or free-cost confirmation,
  schedule, duration, location, deadline, source, verification date, and a clear
  official apply/enroll action.
- Source transparency, freshness warnings, and curator review workflows.
- A no-account, no-profile public experience.
- English-language responsive web pages that meet the launch accessibility
  criteria.

### Existing features that are not V1 launch dependencies

The map, borough resource counts, comparison charts, and broader product-story
pages may remain available, but they do not define V1 success and must not
compete with the primary find–compare–apply path. They should be reconsidered
after the core task passes usability testing.

### Excluded from V1

- Unpaid mentorship, general community resources, scholarships, college-credit
  programs, and paid courses unless they directly support a listed paid-work or
  free-training pathway.
- A general live job board or automated scraping of every NYC job posting.
- Eligibility determinations or legal advice.
- Composite opportunity scores, borough rankings, or claims about actual
  resource availability based on directory counts.
- User accounts, profiles, saved searches, recommendations, alerts, or resume
  uploads.
- Provider self-service submissions.
- Native mobile apps and languages other than English.

## V1 experience

1. **Start:** The landing page offers two clear choices: “Find paid work” and
   “Find free career training.”
2. **Narrow:** The user can enter an age and select service area, delivery
   format, and application status. Age is used only in the current URL/session
   and is not stored as a profile.
3. **Scan:** Result cards show type, open/rolling/upcoming status, pay or “Free,”
   age range, location/delivery, deadline, and last verified date.
4. **Evaluate:** The detail view presents all decision information in plain
   language and distinguishes source facts from Opportunity Map explanations.
5. **Act:** A prominent button opens the provider's official application or
   enrollment page. The user is warned when no direct application link is
   published.
6. **Recover:** Empty results explain which filters constrained the search and
   offer a one-step way to broaden them.

## Required listing fields

Every public V1 listing must provide the following. “Not published by provider”
is allowed only where noted; Opportunity Map must never invent a value.

| Field | Product requirement |
| --- | --- |
| Opportunity name | Provider's current public title |
| Provider | Organization responsible for the opportunity |
| Opportunity type | Paid work or free career training, plus a useful subtype |
| Short description | Plain-language description of the role, training, and expected outcome |
| Application status | Open, rolling, upcoming, or closed; closed items are not shown in default results |
| Age eligibility | Explicit minimum and maximum age, or a provider-published age statement |
| Eligibility summary | Verbatim or faithfully structured provider requirements, with unresolved conditions clearly identified |
| NYC service area | Boroughs or citywide eligibility; this is distinct from the physical location |
| Delivery format | In person, hybrid, or remote |
| Location | Neighborhood/address when attendance is in person; “not published” is permitted |
| Schedule | Days/hours or provider-published commitment; “varies/not published” is permitted |
| Start timing and duration | Dates or the provider's best available timing description |
| Compensation | For paid work: pay/stipend details, or “paid—amount not published” |
| Participant cost | For training: explicitly $0/free; programs with required tuition are excluded |
| Application deadline | Date/time, rolling, or not yet announced |
| How to apply | Brief official instructions and a direct application/enrollment URL when published |
| Official program URL | Provider page describing the opportunity |
| Source and verification | Source organization, source URL, date manually verified, and current health/freshness state |

Optional fields may include credential earned, industry, accommodations contact,
language availability, transit guidance, and tags. Optional data must never be
used to imply eligibility or availability when the provider has not stated it.

## Product requirements

### Discovery and comprehension

- A user can distinguish paid work from free training before opening a listing.
- Filters use language a 16–24-year-old recognizes and do not require knowledge
  of agency names or workforce-program terminology.
- Search and filters preserve the user's context when moving between results and
  details.
- Empty and error states always offer a recovery action.

### Actionability

- Open and rolling opportunities are prioritized over upcoming opportunities;
  closed opportunities are excluded from default public results.
- The primary action leads to the provider's official application or enrollment
  step, not merely a generic organization homepage, whenever such a link exists.
- Missing deadline, pay, schedule, or location information is labeled as missing
  rather than omitted silently.

### Trust and safety

- Every listing identifies its official source and verification date.
- Eligibility claims are traceable to provider language; Opportunity Map does
  not decide whether a user qualifies.
- The public experience does not require registration or collect sensitive
  eligibility data.
- Broken, stale, closed, or materially changed listings enter curator review and
  follow the lifecycle rules in the engineering specification.

### Accessibility and mobile use

- The full find–compare–apply flow works at a 320px viewport and with keyboard
  navigation.
- Status, compensation, deadlines, validation, and errors are never conveyed by
  color alone.
- Public pages target WCAG 2.2 Level AA.

## Launch criteria

V1 is ready for public launch only when all of the following are true:

### Inventory quality

- At least 40 actionable listings are published.
- At least 15 are paid-work opportunities and at least 15 are free career
  training; the remainder may be either type.
- Residents of every borough have at least eight listings they can pursue,
  including citywide and remote options. This measures service eligibility, not
  office location.
- Every listing is open, rolling, or scheduled to open within 60 days.
- 100% of published listings contain every required field or an explicitly
  allowed “not published” value.
- 100% were manually verified against an official source within 30 days of
  launch, and no listing has a confirmed broken source or application link.

### Experience quality

- The five-person usability test meets all success thresholds below.
- The find–compare–apply flow has no critical or serious automated accessibility
  violations and passes a manual keyboard walkthrough.
- The directory, detail page, and application handoff meet the mobile performance
  thresholds defined in the engineering specification.
- A curator can add, correct, close, retire, and re-verify a listing without a
  code change.

### Operational readiness

- A named curator owns weekly health review and the 30-day manual verification
  cadence for open listings.
- The Data Sources and Limitations page explains coverage, verification,
  eligibility uncertainty, and that inclusion is not an endorsement.
- Analytics, if enabled, are privacy-preserving and limited to aggregate funnel
  events needed to assess discovery and application handoff.

## Five-person usability test

### Research question

Can a young NYC resident use Opportunity Map on their normal device to find,
compare, and act on a credible opportunity without coaching?

### Participants

Recruit five NYC residents ages 16–24 who have looked for work or training in
the past year:

- two ages 16–18, one age 19–21, and two ages 22–24;
- representation from at least four boroughs;
- at least three who primarily access the internet on a phone;
- at least one participant who uses keyboard navigation, screen magnification,
  a screen reader, or another assistive access method.

Do not screen on immigration status, income, race, or other sensitive eligibility
attributes. Compensate participants for their time.

### Method

- 45-minute moderated sessions using the participant's preferred mobile or
  desktop device.
- Begin with: “Imagine you want paid work or free career training that you could
  start in the next three months.”
- Ask the participant to think aloud. Do not explain navigation or filter labels.
- Stop before the participant submits any external application or shares
  personal information.

### Tasks

1. Find one paid-work option that appears suitable and explain why.
2. Find one free-training option that appears suitable and explain why.
3. Compare the two options on eligibility, time commitment, location, timing,
   and financial value.
4. Choose one and reach the official application or enrollment step.
5. Explain who published the information, when it was verified, and what the
   participant would confirm before applying.

### Measures

For each task, record completion without help, completion with help, failure,
time, wrong turns, filter misunderstandings, and missing information. Afterward,
ask the participant to rate ease and trust on a 1–5 scale and ask what almost
stopped them from applying.

### Success thresholds

- At least four of five participants complete the full flow without moderator
  help.
- At least four of five reach an official application/enrollment step in five
  minutes or less after choosing an opportunity.
- All five correctly distinguish paid work from free training and can identify
  application status and deadline treatment.
- At least four of five correctly identify the source and verification date.
- No participant encounters a critical accessibility blocker or submits personal
  information during the test.
- Any repeated failure affecting two or more participants is fixed and retested
  before launch.

## Success measures after launch

V1 should initially measure product usefulness, not growth:

- percentage of directory sessions that open a listing detail;
- percentage of listing-detail sessions that use the official apply/enroll link;
- zero-result rate and the filters associated with it;
- percentage of published listings that are open and verified within 30 days;
- broken application-link rate;
- correction reports and time to resolution.

No target is set for total traffic in V1. A small number of successful,
trustworthy application handoffs is more meaningful than broad but unactionable
browsing.

## Risks and mitigations

| Risk | V1 response |
| --- | --- |
| Listings look useful but are not currently actionable | Require application status, deadline treatment, and an official next step |
| “Paid” is confused with a participant fee | Separate compensation from participant cost and use distinct opportunity types |
| Users self-reject because eligibility is unclear | Show age and service area early; preserve provider language; label uncertainty |
| Directory coverage is mistaken for the opportunity market | Avoid borough rankings and disclose selection/coverage limitations |
| Data becomes stale quickly | Verify open listings every 30 days and retain automated weekly link-health review |
| Product scope expands into a generic resource directory | Enforce the paid-work/free-training inclusion rule at curation time |

## Decision log

- V1 optimizes for an application handoff, not exploration time or directory
  breadth.
- One age-defined NYC user replaces separate student and early-career personas.
- Paid work and free training replace five broad program categories.
- Maps and borough comparisons are optional supporting surfaces, not launch
  criteria.
- Compensation, participant cost, status, deadline, schedule, and direct apply
  URL become required product data.
- The PRD defines product outcomes and launch evidence; detailed schemas,
  validation rules, lifecycle states, performance thresholds, and test contracts
  live in `design.md`.
