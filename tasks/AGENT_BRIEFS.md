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

## Step 4 — YOU: time study (about 2 hours)

The agent can't do this one for you; the point is first-hand numbers. Use the
template in `docs/RESEARCH_PLAN.md` Part 1b on 10 programs from the source
inventory. Save the results as `docs/research/TIME_STUDY.md`.

---

## Brief 5 — Labeling guide + eval set scaffolding (agent)

```text
Task: prepare the extraction eval set. Read docs/research/SOURCE_INVENTORY.md
and docs/research/PROBLEM_EVIDENCE.md first.

IMPORTANT: lib/intelligence/ already exists (capture.ts, contracts.ts,
diff.ts, pipeline.ts, adapters/). Read it first. Reuse its capture and
snapshot logic for step 2 instead of writing a parallel implementation.

1. Write evals/LABELING_GUIDE.md: rules for each must-be-right field
   (date formats and rolling deadlines, age ranges like "14–24" vs "under 25",
   hourly pay vs stipend vs free, what counts as a direct apply URL, how to
   label a page that lists multiple programs, when a field is "absent").
2. Write scripts/eval/capture-pages.ts: given a list of URLs in
   evals/pages.json, fetch each page and save the raw body plus metadata
   (url, fetched_at, content_type, sha256) under evals/snapshots/. Respect
   robots.txt, one request at a time, timeout 15s. PDFs saved as-is.
3. Create evals/labels/ with one JSON template per captured page following
   the schema: { field: { value | "absent", evidence_quote } }.
   Leave values EMPTY — I label them by hand.
4. Add unit tests for the capture script (mock fetch). Run all checks.
```

**YOU afterwards:** fill in about 30 label files by hand (about 3 hours). Your
labels are the ground truth, so don't let an agent fill them in.

---

## Brief 6 — Extraction + eval harness (agent)

```text
Task: build the LLM extraction step and the eval runner.

IMPORTANT: read lib/intelligence/ first (contracts.ts, pipeline.ts,
adapters/). Extraction must plug into the existing pipeline and candidate
contracts. Do not create a parallel pipeline. If the contracts need a
change, propose it and stop for my approval before editing.

1. lib/intelligence/extract.ts (new file): takes a snapshot (text or PDF) and returns a
   zod-validated object. Every field = { value, evidence_quote } or
   "Not confirmed". Use the LLM provider's structured output / JSON schema
   mode. The model id and API key come from env vars; never hard-code keys.
2. Deterministic validation after the LLM: evidence_quote must appear in the
   source text (normalized whitespace) or the field becomes "Not confirmed";
   dates must parse; URLs must be absolute https; age ranges must be within 10–30.
3. scripts/eval/run.ts: run extraction over evals/snapshots/, compare against
   evals/labels/, and print per-field: accuracy on stated fields, abstention
   accuracy (correctly "Not confirmed" when label is absent), evidence
   validity, plus mean cost and latency per page. Write
   evals/results/<timestamp>.json and a failure log with a category per miss.
4. Unit tests for validation logic (no network). Run all checks.
```

**Review checklist:** run `scripts/eval/run.ts` yourself and read 5 failures by
hand. Are the failure categories correct?

---

## Later briefs (write them once Brief 6 works)

7. Snapshot + diff + review queue in `/admin` (reuse the existing intelligence
   tables from `.kiro/specs/opportunity-intelligence-data-foundation`)
8. Public mobile flow: Open now / Closing soon / Opening soon, detail page
   checklist, .ics download
9. Scheduled re-check and change detection
10. Fill in the case study from real results, then record the demo video

---

## Cheap ways to use Claude between briefs

- After each brief, ask Claude to "review the diff from Brief N against its
  brief". That's one focused pass, much cheaper than building.
- Ask Claude to write the next brief when an agent gets stuck or the plan
  changes.
