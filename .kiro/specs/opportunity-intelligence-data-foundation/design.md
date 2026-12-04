# Opportunity Intelligence Data Foundation — Design

## 1. Design decisions

- Extend the current PostgreSQL/Drizzle model; do not introduce MongoDB or a
  separate ingestion service.
- Store source evidence before normalized claims.
- Use deterministic parsing, normalization, validation, and diffing first.
- Reuse Entry validation, curator authorization, and public visibility rules.
- Keep four new tables; defer run, graph, embedding, and notification models.

## 2. Flow

```text
SourceRegistry
  -> fetch + sanitize
  -> immutable SourceSnapshot
  -> adapter.parse(snapshot)
  -> validate NormalizedCandidate + evidence
  -> compare with matched Entry
  -> OpportunityCandidate(new | updated | no_change | invalid)
  -> curator review
  -> transaction(Entry upsert + approved OpportunityEvent)
  -> public Pulse query
```

The existing health checker remains separate. Reachability may trigger review,
but it does not create content evidence or approve a change.

## 3. Minimal data model

### `source_registry`

`id`, `name`, `adapter_key`, `canonical_url`, `active`, `review_cadence_days`,
`created_at`, `updated_at`. Canonical URL is unique. Anonymous access is denied;
curator reads/writes are allowed.

### `source_snapshots`

`id`, `source_id`, `captured_at`, `requested_url`, `final_url`, `http_status`,
`content_type`, `content_hash`, `body`, `fetch_status`, `error_code`. Unique on
`(source_id, content_hash)`. Application roles may insert and read as required,
but no update/delete policy exists. Anonymous access is denied.

### `opportunity_candidates`

`id`, `snapshot_id`, `matched_entry_id`, `classification`, `normalized_data`
JSONB, `evidence` JSONB, `field_diff` JSONB, `validation_errors` JSONB,
`review_status`, `reviewer_id`, `reviewed_at`, `review_note`, timestamps. Unique
on `(snapshot_id, normalized_fingerprint)`. Anonymous access is denied.

JSONB is appropriate for the proposal/evidence envelope because it is staging
data, not the public query model. Approved fields are copied into typed Entry
columns. The application validates a versioned shape before any decision.

### `opportunity_events`

`id`, `entry_id`, `candidate_id`, `event_type`, `public_summary`,
`changed_fields` JSONB, `evidence_date`, `source_name`, `approved_at`,
`created_at`. Unique on `(candidate_id, event_type)`. Anonymous selection is
allowed only when the joined Entry is public; writes require curator authority.

## 4. Adapter interface

```ts
interface SourceAdapter {
  key: string;
  supports(source: SourceRegistry): boolean;
  parse(snapshot: SnapshotInput): ParseResult;
}

type ParseResult =
  | { ok: true; candidates: CandidateDraft[] }
  | { ok: false; code: string; warnings: string[] };
```

The DYCD SYEP adapter is narrow and versioned. Selectors or structured-data
paths are explicit. If required anchors disappear or multiple interpretations
are possible, it fails closed. It does not guess from unrelated page text.

## 5. Evidence and normalization

Each populated candidate field includes `snapshotId`, a locator (selector,
structured-data path, or heading), and a short source excerpt. Excerpts are
limited to what is necessary for audit. Normalization trims whitespace,
canonicalizes URLs and enum aliases, serializes dates to UTC, and sorts set-like
arrays. Unknown remains `Not confirmed`; it is not normalized to an empty value.

The normalized fingerprint hashes a stable, versioned serialization of material
fields. Snapshot body hash and normalized fingerprint serve different purposes:
a page may change without a listing changing.

## 6. Deterministic diff

```text
no matched Entry                 -> new
same normalized fingerprint     -> no_change
one or more material fields differ -> updated + field-level diff
validation/parser ambiguity      -> invalid
```

Change detection is pure and has no database or clock dependency. Event mapping
is conservative: opening status maps to `applications_opened`; confirmed
deadline mutation maps to `deadline_changed`; a first approved record maps to
`newly_verified`. `closing_soon` is derived at query/render time from a confirmed
deadline, not stored by the adapter.

## 7. Review and publication transaction

The admin review route uses existing curator middleware and rechecks authority
inside its server action. The approval transaction locks the candidate, rejects
an already-decided state, revalidates the versioned proposal, creates or updates
the Entry, inserts the event, and records the decision. A repeated request
returns the prior result without another event.

Approval does not bypass Entry lifecycle rules. A closing/closed update can
change visibility according to existing query rules; retire remains an explicit
curator action.

## 8. Pilot operating procedure

1. Curator records source selection and why it fits paid work/free training.
2. System captures source or curator uploads a sanctioned capture when automated
   retrieval is blocked.
3. Adapter/manual normalizer creates a candidate with evidence.
4. First curator checks all required fields.
5. Second reviewer checks status, deadline, compensation/cost, and direct URL.
6. Authorized approval publishes the record and event.
7. Curator schedules the next manual verification.

The pilot targets 5–10 records to validate operations. It does not claim borough
coverage and does not replace the V1 launch gate.

## 9. Security and privacy

- Fetch only registry-approved public HTTP(S) destinations using current URL
  safety rules, timeouts, size caps, redirect caps, and content-type allowlists.
- Strip scripts where not required for evidence and never execute source code.
- Do not store request credentials, response cookies, or tracking identifiers.
- RLS denies anonymous reads of operational tables; public events expose a safe
  projection only.
- Log hashes and identifiers, not full captured bodies.

## 10. Testing

- Unit: URL safety, normalization, fingerprints, diff, event mapping, validation.
- Fixture contract: baseline, changed, ambiguous fixtures for the first adapter.
- Integration: migration, RLS, snapshot immutability, idempotent approval, atomic
  Entry/event publication, public projection.
- Regression: existing auth, query visibility, seed validation, and health sweep.
- No live official site is required for deterministic CI.

## 11. Failure behavior

Network, parser, validation, and publication failures retain the last public
Entry unchanged. They create an operational error state for curator review.
Partial writes roll back. Uncertain extraction never changes public content.
