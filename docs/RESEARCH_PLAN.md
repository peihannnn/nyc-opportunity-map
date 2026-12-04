# Research Plan: NYC Youth Opportunity Pipeline

**Status:** Draft · **Owner:** project author · **Started:** 2026-12-02

**Timebox:** Week 1 of the 6-week plan, with source and eval work continuing into week 2

## Purpose

This research decides three things before any new code is written:

1. **What the problem is**, backed by public evidence and a self-run time study (no interviews).
2. **Which 3–5 official sources** the pipeline ingests first.
3. **What "correct" means** for extraction, written down as a labeled eval set.

Every finding should change a decision. If it doesn't, cut that research.

## Research questions

| #   | Question                                                                                  | Decision it informs             | Method                       |
| --- | ----------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------- |
| R1  | How do young people and the adults helping them search for paid work and training today?  | Core user flow, positioning     | Public evidence scan         |
| R2  | What goes wrong: missed deadlines, stale links, eligibility confusion, something else?    | Which feature is the hero       | Public evidence + time study |
| R3  | Which facts must be right for a listing to be useful?                                     | Required schema fields          | Time study + source audit    |
| R4  | Which official sources publish those facts, in what format, and how often do they change? | Source selection, adapter order | Source inventory             |
| R5  | Can an LLM extract those facts with evidence, accurately enough to save curator time?     | Extraction design, review UX    | Eval spike                   |
| R6  | What already exists, and where is the gap?                                                | Positioning in the case study   | Landscape scan               |

---

## Part 1 — Problem evidence, without interviews (R1–R3)

**Timebox:** about half a day in total. No outreach and no scheduling. Everything here can be done alone, at any hour.

Interviews would give the case study a customer quote. This part replaces that quote with two things that are just as credible: **public evidence** of the problem, and **numbers you measure yourself**.

### 1a. Public evidence scan (about 2 hours)

Collect 5–10 pieces of evidence that the problem is real. For each one, record the link, the date, and a one-line paraphrase.

| Where to look                                                       | What to look for                                                           |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Official reports (DYCD, NYC Comptroller, Mayor's Management Report) | Applicant numbers vs. available slots, application windows, audit findings |
| Local news coverage of youth summer jobs                            | Deadline confusion, application problems, demand vs. supply                |
| Public forums (r/nyc, r/AskNYC, r/NYCjobs)                          | The questions young people and parents actually ask                        |
| Provider FAQ pages                                                  | Questions providers felt they had to answer, which reveal confusion        |

These are leads. Verify each source exists and says what you cite before you use it.

**Rules:** paraphrase forum posts and never record usernames. Quote official reports and news only with a citation.

Tally the forum questions by topic (deadline, age, pay, documents, how to apply, is it still open). The tally becomes the **field ranking**: the topics people ask about most are the fields that must be right.

### 1b. Manual search time study (about 2 hours)

Act as the user. This produces first-hand numbers for the case study.

1. Pick 10 real youth programs from the candidate sources in Part 2.
2. For each one, time how long it takes to find five facts: deadline, age range, pay or cost, required documents, and a direct apply link.
3. Record which facts were **missing**, **ambiguous**, or **contradictory** across pages.

```
Program:
Source(s) visited:
Minutes to find all facts:
Deadline:      found / missing / ambiguous    (evidence link)
Age range:     found / missing / ambiguous
Pay or cost:   found / missing / ambiguous
Documents:     found / missing / ambiguous
Apply link:    found / missing / broken
Notes:
```

This gives you a baseline like "finding five facts took X minutes per program, and Y of 10 pages had no clear deadline". The same table becomes the "before" measurement for the operator tool in the case study.

**Exit criterion:** 5+ cited evidence items, a ranked list of must-be-right fields, and a completed time study of 10 programs.

---

## Part 2 — Source inventory (R3–R4)

### Candidate sources to verify

Check each source in a browser before adding it. These are leads, not facts:

- NYC DYCD pages for youth employment programs. Check for Summer Youth Employment (SYEP), Ladders for Leaders, Work, Learn & Grow, Train & Earn, and Advance & Earn, and confirm each program still exists and who runs it.
- DiscoverDYCD (DYCD's program search)
- NYC Workforce1 (Small Business Services) training and job listings
- NYC Open Data: search for youth program, workforce training, and provider datasets
- CUNY continuing education and workforce training pages
- NYC public library systems (NYPL, BPL, QPL): job-readiness programs
- Nonprofit provider pages, which often publish PDFs and flyers (the messiest format)

### Inventory table (fill in for each source)

| Field                 | Notes                                                         |
| --------------------- | ------------------------------------------------------------- |
| Source name and owner | Agency or organization                                        |
| URL                   | Canonical page                                                |
| Format                | HTML, PDF, API/JSON, CSV, JS-rendered page                    |
| Fields published      | Deadline, age, pay, cost, schedule, location, apply URL, docs |
| Update pattern        | Seasonal, rolling, unknown; note dates if observed            |
| Access terms          | robots.txt, terms of use, rate limits                         |
| Stability             | Does the URL or structure change between seasons?             |
| Difficulty            | 1–5, with the reason                                          |

### Selection criteria for the first 3–5 sources

- At least **three different formats** (for example HTML, PDF, and an Open Data API). Format diversity is the technical story.
- At least one source with a **known seasonal deadline**, so change detection has something to detect.
- Publishes at least half of the must-be-right fields from Part 1.
- Allows automated access under its terms.

### Field coverage matrix (output)

Rows are sources, columns are must-be-right fields, and each cell is `published`, `partial`, or `absent`. This matrix justifies the schema and explains why `Not confirmed` exists.

**Exit criterion:** 3–5 sources selected, with written reasons, and a coverage matrix.

---

## Part 3 — Extraction and eval spike (R5)

### Technical questions

| Question                                                        | Spike                                                            |
| --------------------------------------------------------------- | ---------------------------------------------------------------- |
| Structured output with a per-field evidence quote: reliable?    | Run 5 pages and check that each quote appears in the source text |
| PDF handling: text extraction vs. sending the document directly | Compare both on 3 PDFs                                           |
| JS-rendered pages: is a headless browser needed?                | Check whether each chosen source renders without JavaScript      |
| Change detection: hash the raw body or the normalized text?     | Fetch the same page twice and see what changes (timestamps, ads) |
| Cost and latency per page                                       | Log tokens and duration for every spike call                     |

### Eval set design

- **Size:** about 30 source pages across the selected sources, including at least 5 PDFs and at least 5 pages with missing fields.
- **Labels:** for each must-be-right field, record the true value, or `absent` if the page doesn't state it, plus the supporting quote.
- **Labeling guide:** one page of rules for dates, age ranges, pay ("$16/hr" vs. "stipend"), and ambiguity. Write it before labeling.
- **Metrics:**
  - Per-field accuracy on fields the page states
  - **Abstention accuracy:** returns `Not confirmed` when the page is silent. This is the anti-hallucination metric.
  - **Evidence validity:** the cited quote actually appears in the source text
  - Cost and latency per page
- **Failure log:** every miss gets a category (table layout, relative date, multiple programs on one page, ...). The failure analysis is the most valuable part of the case study.

**Exit criterion:** a baseline score on the eval set, with a categorized failure log.

---

## Part 4 — Landscape scan (R6)

Keep this to one page. For each existing tool, record who it serves, what it does well, and what it doesn't do. Verify every claim on the live site.

| Tool                       | Serves | Strength | Gap relative to this project |
| -------------------------- | ------ | -------- | ---------------------------- |
| DiscoverDYCD               |        |          |                              |
| Individual provider sites  |        |          |                              |
| School and nonprofit lists |        |          |                              |
| General job boards         |        |          |                              |

**Output:** a two-sentence gap statement for the case study's "Problem" section.

---

## Deliverables checklist

- [ ] 5+ cited pieces of public evidence of the problem
- [ ] Manual search time study (10 programs)
- [ ] Ranked list of must-be-right fields
- [ ] Source inventory (8+ candidates) and 3–5 selected sources
- [ ] Field coverage matrix
- [ ] Labeling guide and 30-page labeled eval set
- [ ] Spike notes: PDF approach, rendering, change detection, cost
- [ ] Baseline eval score and failure log
- [ ] One-page landscape scan and gap statement

## What this research must not do

- Publish any fact that wasn't verified on an official source
- Collect personal data, including forum usernames
- Expand back to other cities, events, or audiences
