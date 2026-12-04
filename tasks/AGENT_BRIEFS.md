# Agent Briefs (for Codex / Kimi Code)

Each brief is self-contained. Paste **the shared context block plus one brief**
into a new agent session. Run them in order and review each result before
starting the next.

Steps marked **YOU** are for you to do yourself, not an agent.

---

## Shared context (paste at the top of every brief)

```text
Repository: Opportunity Map — Next.js (App Router) + TypeScript + Postgres/Supabase,
Vitest tests. Read CLAUDE.md-style rules below and follow them exactly.

Product focus (decided, do not change): a portfolio project showing an
LLM-assisted ingestion pipeline for NYC youth (ages 16–24) paid work and free
career training. Official source -> immutable snapshot -> LLM extraction with
evidence quotes -> deterministic validation -> diff -> human review -> public
listing. Single city (NYC). No events, no other cities.

Rules:
1. Do NOT commit, push, or create tags. I review and commit.
2. Never invent facts: no made-up deadlines, ages, pay, URLs, coordinates, or
   statistics. Unknown = "Not confirmed". Unverified research = marked UNVERIFIED.
3. Minimal change: touch only what the task needs. No new frameworks or
   databases. Do not redesign existing architecture.
4. Read docs/RESEARCH_PLAN.md and docs/CASE_STUDY_OUTLINE.md for context.
5. Before saying you are done, run: npm run typecheck, npm run lint, npm test,
   npm run build. Report each result honestly, including failures.
6. End with a summary: files changed, what ran, what passed, what was not checked.
```

---

## Step 0 — YOU: save the current state

The City Atlas work is uncommitted. Save it before anything is deleted:

```bash
git add -A
git commit -m "checkpoint: City Atlas final state before scope cut"
git tag archive/city-atlas-v1
```

---

## Brief 1 — Cut scope (agent)

```text
Task: remove features outside the new product focus. The current state is
saved at git tag archive/city-atlas-v1, so deletion is safe.

Remove:
- app/visual-demo/ (city-atlas, living-nyc, opportunity-pulse) and their tests
- app/comparison/ and app/compare/ (borough comparison + its redirect alias),
  and lib/comparison/ if nothing else uses it
- Navigation links, sitemap entries, and product-page mentions pointing to
  removed routes
- npm dependencies used ONLY by removed code (check maplibre-gl,
  @deck.gl/*, and scripts/copy-maplibre-assets.mjs plus the predev/prebuild/
  prestart hooks). Verify with grep before removing each one. Keep leaflet if
  /map still uses it.

Keep: /directory, /directory/[id], /map, /admin, /api, /data-sources, /product.

Method:
1. First, list every file and reference you plan to remove and why, then stop
   and show me the list before deleting anything.
2. After I approve, delete, then grep the repo for any remaining references
   (visual-demo, city-atlas, living-nyc, comparison, maplibre).
3. Run typecheck, lint, tests, build. All must pass.
```

**Review checklist:** the build passes, `/directory` and `/map` load in
`npm run dev`, and the grep for removed names comes back empty (except docs).

---

## Brief 2 — Source inventory (agent with web access)

```text
Task: research official NYC sources for youth (16–24) paid work and free
career training. Write docs/research/SOURCE_INVENTORY.md. No code changes.

Candidates to check (leads, not facts): NYC DYCD youth employment programs
(SYEP, Ladders for Leaders, Work Learn & Grow, Train & Earn, Advance & Earn),
DiscoverDYCD, NYC Workforce1 (SBS), NYC Open Data youth/workforce datasets,
CUNY workforce/continuing-ed training, NYPL/BPL/QPL job-readiness programs,
and 2–3 nonprofit provider pages that publish PDFs.

For each source, actually open the URL and record:
name, owner, canonical URL, format (HTML / PDF / API / CSV / JS-rendered),
fields published (deadline, age range, pay or cost, schedule, location,
apply URL, required documents), update pattern, robots.txt and terms of use,
difficulty 1–5 with reason, and the date you checked it.

If a URL fails or a program no longer exists, say so. Never fill a field from
memory; mark it UNVERIFIED instead.

Then:
- Build a field coverage matrix (sources x fields: published/partial/absent).
- Recommend 3–5 sources for the first pipeline, covering at least 3 formats,
  at least one with a seasonal deadline, all allowing automated access.
  Give one sentence of reasoning per pick.
```

---

## Brief 3 — Problem evidence (agent with web access)

```text
Task: collect public evidence that finding NYC youth job/training programs is
hard. Write docs/research/PROBLEM_EVIDENCE.md. No code changes.

Find 5–10 items from: official reports (DYCD, NYC Comptroller, Mayor's
Management Report — e.g. SYEP applicants vs. slots), local news, provider FAQ
pages, and public forums (r/nyc, r/AskNYC, r/NYCjobs).

For each item: link, publication date, a one-line paraphrase, and the exact
figure if it is a statistic. Open every link; drop anything you can't verify.
Forum posts: paraphrase only, never record usernames.

Then tally forum questions by topic (deadline, age, pay, documents, how to
apply, still open?) and output a ranked list of "must-be-right" fields.
Finish with a two-sentence gap statement.
```

---

## Step 4 — SKIPPED: manual time study

Replaced on 2026-12-03 by building on open data first. The time study can be
added later if you want a "before" number for the case study.

---

## Data decision: two NYC Open Data sources (chosen 2026-12-03)

Product framing: **"Paid City jobs and funded training in NYC: what you can
apply for now, and what it costs."** Source A is time-boxed (deadlines);
source B is an evergreen catalog (no deadlines).

### Source A: Jobs NYC Postings

Verified 2026-12-03 via the Socrata API (dataset id `kpav-sd4t`, owner DCAS,
updated weekly, last update 2026-12-01, no auth needed for read access).
Endpoint: `https://data.cityofnewyork.us/resource/kpav-sd4t.json`

**Why it fits:** real, current NYC City job postings with structured fields for
`post_until` (deadline), `salary_range_from/to` + `salary_frequency` (pay),
`career_level`, `full_time_part_time_indicator`, `residency_requirement`,
`to_apply` (how to apply), `hours_shift`, plus free text in `job_description`,
`minimum_qual_requirements`, `preferred_skills`, `additional_information`.

**Facts that shape the design (all verified):**

- `career_level` values: Student (74 total, 27 open now), Entry-Level (296
  total, 114 open now), plus Experienced, Manager, Executive.
- `posting_type` is `Internal` or `External`. About half of Student/Entry-Level
  rows are **Internal** (City employees only). Public listings must use
  **External only**.
- `post_until` is a **text** field like `18-DEC-2026`, not an ISO date, and a few
  rows are null. Parsing and null handling are part of the job.
- Eligibility (for example "matriculation at an accredited college") is only in
  free text. That is the LLM extraction target.
- There is no age field and no verified apply URL column. `to_apply` is text
  that must be read, not assumed to be a link. Age stays "Not confirmed" unless
  the text states it.

### Source B: SBS Courses/Training Provider Listing

Verified 2026-12-03 (dataset id `fgq8-am2v`, owner Dept. of Small Business
Services, updated 2026-11-23, 395 rows). Endpoint:
`https://data.cityofnewyork.us/resource/fgq8-am2v.json`

Fields: `organization_name`, `course_name`, `coursedescription`, `keywords`,
`cost_total`, `cost_includes`, `duration`, `duration_unit`, `numhours`,
`prerequisites`, `delivery_method`, `schedule`, `financial_aid_services`,
`is_sbs`, `is_hra`, `borough`, `neighborhood`, `address1`, `zip_code`,
`website`, `phone1`.

Design facts (verified):

- **No unique id column.** Build a stable key from a hash of normalized
  `organization_name` + `course_name` + `address1`.
- **No deadline, no age field, no apply URL.** Enrollment is rolling and
  `schedule` often says "Check with school". These stay "Not confirmed". The
  `website` field is the school's site, not a course application link.
- `prerequisites` contains raw HTML (for example `<p>...`). Strip tags before
  display or extraction, and keep the raw value in the snapshot.
- `cost_total` is text (for example "3500"); `cost_includes` is a text blob.
  Normalize cost to a number only when parsing is unambiguous.
- `is_sbs` marks courses where a City training-grant voucher covers the cost.
  Never describe a course as "free" unless the data says so.
- **Personal data:** the dataset has `contact_firstname`, `contact_lastname` and
  `fax`. Do NOT store or display them. Use organization-level fields only.

**Honest scope change:** this is NYC City government student and entry-level
jobs (College Aide, entry-level titles), not the 14–24 SYEP program audience.
SYEP / Ladders / Kingsborough / BPL LevelUP (HTML and PDF pages from
`docs/research/SOURCE_INVENTORY.md`) become the **second source** later, to
show format diversity. Product framing for now: "paid City jobs and student
positions you can apply to right now, with verified deadlines."

---

## Brief 4 — Open-data ingestion (agent)

```text
Task: ingest the NYC Open Data "Jobs NYC Postings" dataset (id kpav-sd4t)
into the existing intelligence pipeline.

IMPORTANT: read lib/intelligence/ first (contracts.ts, capture.ts, diff.ts,
pipeline.ts, ingest.ts, adapters/) and .kiro/specs/opportunity-intelligence-
data-foundation. Reuse its snapshot/candidate/diff concepts. Do not create a
parallel pipeline. If the contracts must change, propose the change and stop
for my approval.

1. Adapters: lib/intelligence/adapters/jobs-nyc.ts (source A) and
   lib/intelligence/adapters/sbs-courses.ts (source B, see the facts under
   Source B in this file: stable hash key, strip HTML from prerequisites,
   drop contact name/fax fields, no deadline). Source A details: Fetch with the Socrata JSON
   API using $where for posting_type='External' AND career_level in
   ('Student','Entry-Level'). Page with $limit/$offset, send a descriptive
   User-Agent, timeout 20s, retry with backoff on 5xx. No auth.
2. Immutable snapshot: store the raw JSON response body, request URL,
   fetched_at, and sha256 for every fetch.
3. Normalize to a candidate: job_id, agency, business_title, career_level,
   pay (from, to, frequency), employment type, work_location, residency text,
   post_until parsed to an ISO date (the source is text like "18-DEC-2026";
   null or unparseable becomes "Not confirmed", never a guess), raw free-text
   fields kept verbatim, and source URL per job_id.
4. Deterministic diff against the previous snapshot by job_id: new, closed
   (no longer returned or post_until passed), changed (list the changed
   fields, flag deadline/pay changes as material).
5. Unit tests with a small committed fixture of 5-10 REAL rows fetched from the
   API (include one null post_until and one odd salary). Tests must not hit the
   network.
6. scripts/ingest-open-data.ts running both adapters and printing per-source
   counts (fetched, new, changed, closed, Not confirmed deadlines; for source B
   also courses with empty prerequisites and unparseable cost).

Run typecheck, lint, tests, build and report honestly.
```

**Review checklist:** the fixture rows are real, the Internal filter is
present, and null deadlines stay "Not confirmed".

---

## Brief 5 — LLM extraction from free text (agent)

```text
Task: extract eligibility facts the dataset does not structure, from
job_description, minimum_qual_requirements, preferred_skills,
additional_information and to_apply.

Source A fields: education_requirement (for example "enrolled at an accredited
college"), minimum_age (only if the text states one), documents_or_materials,
how_to_apply (text as written), residency_required (yes/no/unclear),
and any stated schedule detail.
Source B fields: prerequisites_summary, education_or_license_required,
cost_total_usd (only if the text is unambiguous), cost_includes_summary,
financial_aid_available (yes/no/unclear, with the quote), delivery_method.

Rules:
- Every extracted field is { value, evidence_quote } or "Not confirmed".
- Deterministic validation after the LLM: evidence_quote must appear in the
  source text after whitespace normalization, or the field is downgraded to
  "Not confirmed". minimum_age must be an integer 14-30.
- Model id and API key come from environment variables. Never hard-code or
  print keys. Use the provider's structured-output / JSON-schema mode and a
  zod schema.
- Put it in lib/intelligence/extract.ts and plug it into the pipeline from
  Brief 4. Do not call the network in unit tests (mock the model).
- Log tokens, cost estimate and latency per posting.

Run typecheck, lint, tests, build and report honestly.
```

---

## Brief 6 — Eval harness (agent)

```text
Task: build the eval runner. The ground-truth labels are written BY ME, not by
you.

1. scripts/eval/sample.ts: pick 25 cases from the latest snapshots, 15 from
   source A (external Student/Entry-Level) and 10 from source B (stable seed, include some null-deadline rows and some
   with empty minimum_qual_requirements) and write evals/cases/<job_id>.json
   containing the source text plus an EMPTY label template per field:
   { value | "absent", evidence_quote }.
2. evals/LABELING_GUIDE.md: short rules for each field (what counts as
   "absent", how to treat "or equivalent" wording, ranges, multiple levels in
   one posting).
3. scripts/eval/run.ts: run extraction over labeled cases only and print
   per-field accuracy on stated fields, abstention accuracy (correctly "Not
   confirmed" when the label is absent), evidence validity, and mean cost and
   latency. Write evals/results/<timestamp>.json plus a failure log with a
   category for each miss.
4. Tests for scoring logic (no network). Run all checks.
```

**YOU afterwards:** label the 25 cases by hand (about 45 minutes; shorter than
the old 30-page plan because each case is a short posting). Do not let an agent
fill in labels.

---

## Brief D — Deploy and publish assets (run after Brief 6)

Why this order: a live demo and eval numbers are what make the repo credible.
Do not deploy before the app shows real ingested data instead of the
hand-written seed.

**YOU first** (agents must never see these values):

1. Create a hosted Supabase project and a Vercel project.
2. Put the Supabase URL, anon key, service-role key, database URL, and any
   cron secret into Vercel environment variables yourself.
3. Run the committed migrations against the hosted database.

```text
Task: make the repo deployable and ready to publish. Do not commit or push.
Never print, log, or write any secret value; use placeholders in docs.

1. Read vercel.json, .env.local.example, docs/local-dev.md, middleware.ts.
   List every environment variable the app needs, mark each public/server-only,
   and make sure .env.local.example documents all of them with no real values.
2. Write docs/deploy.md: hosted Supabase setup, migration step, Vercel env
   vars, how the weekly health-check cron is authenticated, and a post-deploy
   smoke checklist (/, /directory, /map, /admin/login redirect, /api/health-check
   rejects unauthenticated calls).
3. Add a production data path: a documented command that ingests the two Open
   Data sources into the hosted database through the normal review flow.
   The public demo must not show hand-written seed entries.
4. Fix app/product/page.tsx: replace the hardcoded GitHub URL with a value
   read from one constant, and tell me which URL you used. Do not guess it.
5. Add a root-level docs/screenshots/ folder and a Playwright-free capture
   checklist in docs/deploy.md (list the 4 pages to capture, desktop + mobile).
   Do not generate fake screenshots.
6. Run typecheck, lint, test, build. Report each result and what was not
   checked (the live deploy itself is mine to verify).
```

**Review checklist:** no secret appears in the diff, `.env.local.example` is
complete, the demo path never uses `data/seed.dev.json`, and the cron endpoint
still rejects unauthenticated calls.

**YOU afterwards:** deploy, take the screenshots and a 60-90 second GIF, then
add the live URL and images to the README.

---

## Later briefs (write them once Brief 6 works)

7. Review queue in `/admin` (reuse the existing intelligence
   tables from `.kiro/specs/opportunity-intelligence-data-foundation`)
8. Public mobile flow: Open now / Closing soon / Opening soon, detail page
   checklist, .ics download
9. Scheduled re-check and change detection
10. Fill in the case study from real results, then record the demo video
    (Brief D above, deploy and screenshots, comes right after Brief 6.)

---

## Cheap ways to use Claude between briefs

- After each brief, ask Claude to "review the diff from Brief N against its
  brief". That's one focused pass, much cheaper than building.
- Ask Claude to write the next brief when an agent gets stuck or the plan
  changes.
