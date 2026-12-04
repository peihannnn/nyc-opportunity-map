# Case Study Outline

**Audience:** forward-deployed engineering hiring managers and interviewers

**Length target:** about 1,500 words plus one diagram, one results table, and a 3-minute video

**Rule:** every number and quote comes from real evidence. Write `TBD` until it exists. Never describe planned work as shipped.

Each section lists what to write, the evidence it needs, and where that evidence comes from (see `docs/RESEARCH_PLAN.md`).

---

## Title and one-liner

> **[Working title]: Turning NYC's official job data into verified,
> deadline-aware listings a young adult can trust**
>
> An LLM-assisted ingestion pipeline with human review, evaluated on [N] real
> source pages.

## TL;DR (3 bullets, written last)

- **Problem:** [one sentence, backed by a re-verified cited statistic]
- **What I built:** source → snapshot → LLM extraction with evidence → diff → human review → public listing
- **Result:** [eval scores from `evals/results/`], [publishable vs. ingested from `map:report`], [cost per listing]

Links: live URL · demo video · repository

---

## 1. Problem and user

- Who is struggling: young New Yorkers starting their careers, and the adults helping them.
- One or two cited facts, such as SYEP applicants vs. available slots (use re-verified items; see the log in `docs/research/PROBLEM_EVIDENCE.md`).
- What people actually ask: the forum question tally (for example, "most questions were about how to apply and age limits").
- The stale-copy finding: three secondary pages showed a 2026 SYEP deadline two weeks earlier than the official one.
- Why existing tools don't solve it: the gap statement from the landscape scan.
- **Be explicit about alignment:** the research is mostly about youth summer programs, but the published listings are NYC government entry-level and student jobs, the source the pipeline can ingest and verify today. Say so; do not imply the site covers SYEP.

**Evidence:** public evidence scan (re-verified 2026-12-04), forum tally, landscape scan. A timed manual search was planned but skipped; do not cite one.

## 2. Constraints

FDE readers care how you work within real limits. State them plainly:

- **Trust:** never publish an unverified deadline, eligibility rule, or pay figure.
- **Privacy:** no accounts and no personal data; the users are young people.
- **Messy inputs:** HTML, PDFs, and APIs, each published differently and changing by season.
- **Resources:** solo builder, [budget] per month for LLM calls and hosting, 6 weeks.

## 3. Scoping: what I cut and why

This section shows product judgment, which matters a lot in FDE interviews.

- **Where I started:** a multi-city event atlas (NYC, SF, Las Vegas) with density maps on synthetic data. Include one screenshot.
- **Why I cut it:** a different user, no real data, and it couldn't make a promise it could keep.
- **What I narrowed to:** one city, one source the pipeline can verify (Jobs NYC), one question ("What can I apply to now?").
- **What the data forced:** the SBS training source turned out to be mostly paid courses ($500–$15,000), so it is ingested but not published; 138 of 188 job postings name no borough, so they are not published rather than guessed. Use `npm run map:report` for current numbers.
- **What I kept** and why: the pipeline and the trust model.

**Evidence:** the archive git tag, before and after screenshots, the research finding that drove the cut (the field ranking), and the `map:report` output.

## 4. Architecture

- One diagram: sources → fetch and snapshot → extract → validate → diff → review queue → publish → public site, plus the scheduled re-check loop.
- A short paragraph per stage covering what it guarantees, for example "Snapshots are immutable, so every published fact traces back to the exact bytes it came from."
- Stack choices with one-line reasons: Next.js, Postgres with row-level security, Supabase auth, the LLM provider and model, the scheduler.

**Evidence:** architecture diagram, schema excerpt.

## 5. The hard part: extracting facts from messy sources

- Show 2–3 real source examples side by side with the extracted output: an HTML page, a PDF, and a page with missing fields.
- Design decisions:
  - Every field needs an evidence quote, or it stays `Not confirmed`.
  - Deterministic validation runs after the LLM (dates, URLs, age ranges).
  - How you handled [the hardest format you hit].
- One thing that didn't work, and what you changed.

**Evidence:** spike notes, before and after prompt or schema versions.

## 6. Evaluation

The centerpiece. Keep it concrete.

- **Method:** [N] labeled pages, how they were selected, labeling rules.
- **Results table:**

| Field      | Accuracy (stated) | Abstention accuracy | Evidence valid |
| ---------- | ----------------- | ------------------- | -------------- |
| Deadline   | TBD               | TBD                 | TBD            |
| Age range  | TBD               | TBD                 | TBD            |
| Pay / cost | TBD               | TBD                 | TBD            |
| Apply URL  | TBD               | TBD                 | TBD            |

- **Failure analysis:** top 3 failure categories with an example of each, and what you changed. Include the score before and after.
- **Cost and latency:** per page, and per month at the current source count.

**Evidence:** eval harness output, failure log.

## 7. The operator tool

- The review queue: source quote next to the extracted field, with approve, edit, or reject.
- Time per listing: **not measured.** No manual baseline exists (the time study was skipped). Either time yourself checking a few postings by hand vs. reviewing extracted candidates, or leave this out; do not estimate it.
- One screenshot.

## 8. Reliability and operations

- Scheduled re-checks, change detection, and how material changes reach the review queue.
- One real detected change, if one happens during the project (seasonal deadlines make this likely).
- Monitoring: source health, failed fetches, extraction errors.
- CI gates: typecheck, lint, tests, build, row-level security checks.

## 9. Outcome

Report only what really happened:

- Sources ingested, listings published, eval score.
- Minutes per listing: manual baseline vs. with the pipeline.
- Usage, if any: link clicks to official apply pages. If there is none, say so.

## 10. What I'd do differently

- Two or three honest lessons, such as "I built visuals before data", "I should have written the labeling guide first", or "PDF tables needed a different approach".

## 11. Next steps, if deployed for real

- What a real customer engagement would add: user research with counselors and providers, more sources, multilingual listings, partner feeds, SLA monitoring.
- What would have to be true before scaling: eval thresholds, curator capacity.

---

## Demo video script (3 minutes)

1. **0:00–0:20:** the problem, in one sentence plus one re-verified statistic.
2. **0:20–1:00:** a real source page, then the extracted candidate with evidence highlighted.
3. **1:00–1:40:** the review queue: approve one, edit one, and one that stays `Not confirmed`.
4. **1:40–2:15:** the public mobile view: Closing soon, detail, add to calendar.
5. **2:15–2:45:** the eval results table and one failure you fixed.
6. **2:45–3:00:** what you'd build next.

## Interview talking points to prepare

- Why I cut the multi-city atlas (scoping under ambiguity)
- How I prevent hallucinated deadlines (evidence plus abstention metric)
- A source that broke and how I adapted (debugging messy customer data)
- How I'd deploy this for a real agency (stakeholders, rollout, monitoring)
