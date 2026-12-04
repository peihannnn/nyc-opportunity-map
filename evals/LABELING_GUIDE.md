# Labeling guide

You write the ground truth. The extractor is then scored against it, so the
numbers are only meaningful if the labels are your honest reading of the text,
**made without looking at the model's output first.**

Each file in `evals/cases/` holds the exact text the model sees (`inputs`) and
one label per field (`labels`). Every label starts as `{ "status": "unlabeled" }`.
Replace each one with exactly one of:

```json
{ "status": "absent" }
{ "status": "stated", "value": "...", "evidence_quote": "..." }
```

A field left `unlabeled` is **not scored**; it is excluded, not counted as
right or wrong. A case is scored when at least one field is labeled and every
`evidence_quote` appears in the text. Run `npm run eval:run` (dry run) to see
how many cases each field has and what is wrong with the rest.

## Minimum set (start here)

Label these four fields on all 15 `jobs-nyc-*` cases (60 labels, about 20-30
minutes). They are the extracted fields that can appear on a public listing:

1. `residency_required`
2. `education_requirement`
3. `minimum_age`
4. `documents_or_materials`

**Easiest way:** run `npm run eval:label` and open <http://localhost:4321>.
The page shows each posting next to these four fields; select words in the
posting and press "Use selected text" to copy a quote exactly. It saves into
the case files, checks each label with the same rules as the eval, and never
suggests an answer.

Leave every other field `unlabeled` unless you have time. Label a field on
**every** case or on none, so each field's score covers the same postings.
Report results with the field names and `n`, for example "residency, n=15".

## Core rules

1. **`absent` means the text does not say it.** Do not use your own knowledge
   of the program, and do not infer. "Students may apply" does not state a
   minimum age.
2. **`stated` needs a quote copied exactly** from one `inputs` field. Copy it
   character for character; whitespace differences are ignored. Prefer the
   shortest quote that proves the value (at least 8 characters).
3. **When unsure between stated and absent, choose `absent`.** The product rule
   is that unknown stays "Not confirmed".
4. **Label from the text, not the title.** Only the fields under `inputs` count.

## Field rules

| Field                                                     | `stated` when...                                                                                                                                | `value`                           |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `education_requirement` / `education_or_license_required` | The text requires a specific education level, enrollment, license, or certificate. "Preferred" is not required: `absent` (see "or equivalent"). | Short phrase                      |
| `minimum_age`                                             | A number is explicitly given as a minimum age ("at least 18", "must be 16 or older", "ages 16-24" gives 16).                                    | The integer. Only 14-30 is valid. |
| `documents_or_materials`                                  | The text lists things to submit (resume, cover letter, transcript, ID).                                                                         | Short phrase                      |
| `how_to_apply`                                            | The text tells you how to apply (a portal, an email, a link to click).                                                                          | Short phrase                      |
| `residency_required`                                      | The text says NYC residency is, or is not, required.                                                                                            | `"yes"` or `"no"`                 |
| `schedule_detail`                                         | Hours, days, shifts, or duration are given.                                                                                                     | Short phrase                      |
| `prerequisites_summary`                                   | Something is required before starting (prior course, skill, level).                                                                             | Short phrase                      |
| `cost_total_usd`                                          | One unambiguous total cost in dollars.                                                                                                          | The number, e.g. `1250`           |
| `cost_includes_summary`                                   | The text says what the cost covers.                                                                                                             | Short phrase                      |
| `financial_aid_available`                                 | The text says aid is, or is not, available.                                                                                                     | `"yes"` or `"no"`                 |
| `delivery_method`                                         | In person, online, or hybrid is given.                                                                                                          | Short phrase                      |

## Judgment calls

- **"Or equivalent" wording** ("a degree or equivalent experience"): the
  requirement is stated, and the quote should include the "or equivalent" part.
- **Ranges** ("$800-$1,200"): not an unambiguous total, so `cost_total_usd` is
  `absent`. For ages, a range's lower bound is the minimum age.
- **Multiple levels in one posting** (several titles, tiers, or sessions with
  different values): if the values conflict, label `absent`. If they agree, label
  `stated` with a quote from one of them.
- **Free is not a cost.** "Free" or "no cost" does not state a dollar total, so
  `cost_total_usd` is `absent`. Mention it in `cost_includes_summary` only if
  the text says what is covered.
- **Conditions in the text** ("residency required within 90 days of hire"):
  still `stated`, `"yes"`.
- **Copy and paste errors in the source** (odd encodings, run-on text): quote
  what is there; do not clean it up.

## How text fields are scored

Typed fields (`minimum_age`, `cost_total_usd`, yes/no fields) must match your
`value` exactly. Text fields are scored on **evidence**: the model is correct if
the quote it cites overlaps your `evidence_quote`. So the quote you choose
matters more than how you word `value`.

## Do not

- Let an agent or the model fill in labels.
- Edit labels after seeing a results file to make a score better. If you find a
  genuine labeling mistake, fix it and note it in the case study.
