import type postgres from "postgres";
import type { Sql, TransactionSql } from "postgres";

import { validateCandidate, type NormalizedCandidateV1 } from "./contracts";
import { eventTypeForDiff, type FieldChange } from "./diff";
import {
  eventTypeForSourceDiff,
  mapSourceCandidate,
  publishedSourceUrlFor,
} from "./map-to-entry";

export type PublicationSql = ReturnType<typeof postgres>;
type PublicationExecutor = Sql | TransactionSql;

export type PublicationResult =
  | { ok: true; entryId: string; eventId: string; idempotent: boolean }
  | {
      ok: false;
      reason: "not_found" | "not_publishable" | "invalid" | "stale_candidate";
    };

interface LockedCandidate {
  id: string;
  reviewStatus: string;
  classification: string;
  matchedEntryId: string | null;
  baseEntryUpdatedAt: Date | string | null;
  normalizedData: unknown;
  evidence: unknown;
  fieldDiff: Record<string, FieldChange>;
  capturedAt: Date | string;
  sourceName: string;
}

export interface PublishOptions {
  /** Curator-chosen borough, used only when the source names none. */
  boroughOverride?: string;
}

export async function publishCandidate(
  sql: PublicationSql,
  candidateId: string,
  reviewerId: string,
  options: PublishOptions = {},
): Promise<PublicationResult> {
  return sql.begin(async (tx) => {
    const candidates = await tx<LockedCandidate[]>`
      SELECT
        c.id,
        c.review_status AS "reviewStatus",
        c.classification,
        c.matched_entry_id AS "matchedEntryId",
        c.base_entry_updated_at AS "baseEntryUpdatedAt",
        c.normalized_data AS "normalizedData",
        c.evidence,
        c.field_diff AS "fieldDiff",
        s.captured_at AS "capturedAt",
        r.name AS "sourceName"
      FROM opportunity_candidates c
      JOIN source_snapshots s ON s.id = c.snapshot_id
      JOIN source_registry r ON r.id = s.source_id
      WHERE c.id = ${candidateId}
      FOR UPDATE OF c
    `;
    const candidate = candidates[0];
    if (!candidate) return { ok: false, reason: "not_found" } as const;

    // Schema-v2 candidates hold raw source facts. They are published only if
    // they map cleanly onto the public Entry contract (see map-to-entry.ts);
    // the mapped result then goes through the same validation as v1.
    const isSourceCandidate =
      candidate.normalizedData !== null &&
      typeof candidate.normalizedData === "object" &&
      "schemaVersion" in candidate.normalizedData &&
      candidate.normalizedData.schemaVersion === 2;
    let candidateInput: unknown = candidate.normalizedData;
    let evidenceInput: unknown = candidate.evidence;
    if (isSourceCandidate) {
      const mapped = mapSourceCandidate(candidate.normalizedData, {
        verifiedAt: candidate.capturedAt,
        boroughOverride: options.boroughOverride,
      });
      if (!mapped.ok) return { ok: false, reason: "not_publishable" } as const;
      candidateInput = mapped.input;
      evidenceInput = mapped.evidence;
    }

    if (candidate.reviewStatus === "approved") {
      const existing = await tx<{ entryId: string; eventId: string }[]>`
        SELECT entry_id AS "entryId", id AS "eventId"
        FROM opportunity_events
        WHERE candidate_id = ${candidateId}
        ORDER BY created_at ASC
        LIMIT 1
      `;
      if (!existing[0]) throw new Error("Approved candidate has no event.");
      return { ok: true, ...existing[0], idempotent: true } as const;
    }
    if (
      candidate.reviewStatus !== "pending" ||
      candidate.classification === "invalid" ||
      candidate.classification === "no_change" ||
      candidate.classification === "closed"
    ) {
      return { ok: false, reason: "not_publishable" } as const;
    }

    const validated = validateCandidate(candidateInput, evidenceInput);
    if (!validated.valid) return { ok: false, reason: "invalid" } as const;

    const eventType = isSourceCandidate
      ? eventTypeForSourceDiff(candidate.classification, candidate.fieldDiff)
      : eventTypeForDiff(
          candidate.classification as "new" | "updated",
          candidate.fieldDiff,
        );
    if (!eventType) return { ok: false, reason: "not_publishable" } as const;

    let entryId = candidate.matchedEntryId;
    if (isSourceCandidate) {
      // Source candidates carry no matched entry: identify the public entry by
      // its per-record source URL, and lock it before updating.
      const existing = await tx<{ id: string }[]>`
        SELECT id FROM entries
        WHERE source_url = ${validated.candidate.entry.source_url}
        ORDER BY created_at ASC
        LIMIT 1
        FOR UPDATE
      `;
      if (existing[0]) {
        await updateEntry(tx, existing[0].id, validated.candidate);
        entryId = existing[0].id;
      } else {
        entryId = await insertEntry(tx, validated.candidate);
      }
    } else if (entryId) {
      const current = await tx<{ updatedAt: Date | string }[]>`
        SELECT updated_at AS "updatedAt" FROM entries
        WHERE id = ${entryId}
        FOR UPDATE
      `;
      if (!current[0]) return { ok: false, reason: "stale_candidate" } as const;
      if (
        !candidate.baseEntryUpdatedAt ||
        new Date(current[0].updatedAt).getTime() !==
          new Date(candidate.baseEntryUpdatedAt).getTime()
      ) {
        return { ok: false, reason: "stale_candidate" } as const;
      }
      await updateEntry(tx, entryId, validated.candidate);
    } else {
      const inserted = await insertEntry(tx, validated.candidate);
      entryId = inserted;
    }

    const summary = publicSummary(eventType, validated.candidate);
    const events = await tx<{ id: string }[]>`
      INSERT INTO opportunity_events (
        entry_id, candidate_id, event_type, public_summary, changed_fields,
        evidence_date, source_name
      ) VALUES (
        ${entryId}, ${candidate.id}, ${eventType}, ${summary},
        ${JSON.stringify(candidate.fieldDiff)}::jsonb,
        ${new Date(candidate.capturedAt).toISOString()}, ${candidate.sourceName}
      )
      ON CONFLICT (candidate_id, event_type)
      DO UPDATE SET public_summary = EXCLUDED.public_summary
      RETURNING id
    `;
    const eventId = events[0]?.id;
    if (!eventId) throw new Error("Publication event returned no id.");
    // For source candidates, keep an audit record of exactly what was
    // published and the evidence for each field, including curator choices.
    const publication = isSourceCandidate
      ? {
          publication: {
            entryId,
            entry: validated.candidate.entry,
            evidence: evidenceInput,
            curatorOverrides: options.boroughOverride
              ? { borough: options.boroughOverride }
              : {},
          },
        }
      : {};
    await tx`
      UPDATE opportunity_candidates
      SET review_status = 'approved', reviewer_id = ${reviewerId},
          reviewed_at = now(), updated_at = now(),
          normalized_data = normalized_data || ${JSON.stringify(publication)}::jsonb
      WHERE id = ${candidate.id}
    `;
    return { ok: true, entryId, eventId, idempotent: false } as const;
  });
}

export type CloseResult =
  | { ok: true; closedEntryId: string | null }
  | { ok: false; reason: "not_found" | "not_closable" };

/**
 * Curator confirms that a Jobs NYC posting closed (expired or no longer in the
 * source). Marks the matching public entry Closed, which removes it from the
 * directory and Pulse; re-publishing later reopens it. If the posting was never
 * published there is nothing to hide, and the candidate is simply approved.
 * No public event is written: closures are recorded on the candidate.
 */
export async function closeListing(
  sql: PublicationSql,
  candidateId: string,
  reviewerId: string,
): Promise<CloseResult> {
  return sql.begin(async (tx) => {
    const rows = await tx<
      {
        reviewStatus: string;
        classification: string;
        normalizedData: unknown;
      }[]
    >`
      SELECT review_status AS "reviewStatus", classification,
             normalized_data AS "normalizedData"
      FROM opportunity_candidates WHERE id = ${candidateId}
      FOR UPDATE
    `;
    const candidate = rows[0];
    if (!candidate) return { ok: false, reason: "not_found" } as const;
    const url = publishedSourceUrlFor(candidate.normalizedData);
    if (
      candidate.reviewStatus !== "pending" ||
      candidate.classification !== "closed" ||
      !url
    )
      return { ok: false, reason: "not_closable" } as const;

    const entries = await tx<{ id: string }[]>`
      SELECT id FROM entries WHERE source_url = ${url}
      ORDER BY created_at ASC LIMIT 1
      FOR UPDATE
    `;
    const entryId = entries[0]?.id ?? null;
    if (entryId)
      await tx`
        UPDATE entries SET application_status = 'Closed', updated_at = now()
        WHERE id = ${entryId}
      `;
    await tx`
      UPDATE opportunity_candidates
      SET review_status = 'approved', reviewer_id = ${reviewerId},
          reviewed_at = now(), updated_at = now(),
          normalized_data = normalized_data || ${JSON.stringify({
            publication: { closedEntryId: entryId },
          })}::jsonb
      WHERE id = ${candidateId}
    `;
    return { ok: true, closedEntryId: entryId } as const;
  });
}

export async function rejectCandidate(
  sql: PublicationSql,
  candidateId: string,
  reviewerId: string,
  note: string,
): Promise<boolean> {
  return sql.begin(async (tx) => {
    const rows = await tx<{ reviewStatus: string }[]>`
      SELECT review_status AS "reviewStatus"
      FROM opportunity_candidates
      WHERE id = ${candidateId}
      FOR UPDATE
    `;
    if (!rows[0] || rows[0].reviewStatus !== "pending") return false;
    await tx`
      UPDATE opportunity_candidates
      SET review_status = 'rejected', reviewer_id = ${reviewerId},
          reviewed_at = now(), review_note = ${note.slice(0, 1000)}, updated_at = now()
      WHERE id = ${candidateId}
    `;
    return true;
  });
}

async function insertEntry(
  sql: PublicationExecutor,
  candidate: NormalizedCandidateV1,
): Promise<string> {
  const e = candidate.entry;
  const rows = await sql<{ id: string }[]>`
    INSERT INTO entries (
      program_name, organization_name, description, category,
      stage_eligibility, cost_classification, borough, neighborhood, tags,
      latitude, longitude, eligibility_notes, application_status, deadline_type,
      application_deadline, direct_next_step_url, schedule_summary,
      delivery_format, compensation_summary, website_url, source_org_name,
      source_url, last_verified_at
    ) VALUES (
      ${e.program_name}, ${e.organization_name}, ${e.description}, ${e.category},
      ${e.stage_eligibility}, ${e.cost_classification}, ${e.borough},
      ${e.neighborhood ?? null}, ${e.tags ?? null}, ${e.latitude ?? null},
      ${e.longitude ?? null}, ${e.eligibility_notes ?? null},
      ${e.application_status}, ${e.deadline_type},
      ${e.application_deadline ?? null},
      ${e.direct_next_step_url ?? null}, ${e.schedule_summary},
      ${e.delivery_format}, ${e.compensation_summary}, ${e.website_url},
      ${e.source_org_name}, ${e.source_url}, ${e.last_verified_at}
    ) RETURNING id
  `;
  if (!rows[0]) throw new Error("Entry publication returned no id.");
  return rows[0].id;
}

async function updateEntry(
  sql: PublicationExecutor,
  entryId: string,
  candidate: NormalizedCandidateV1,
): Promise<void> {
  const e = candidate.entry;
  await sql`
    UPDATE entries SET
      program_name = ${e.program_name}, organization_name = ${e.organization_name},
      description = ${e.description}, category = ${e.category},
      stage_eligibility = ${e.stage_eligibility}, cost_classification = ${e.cost_classification},
      borough = ${e.borough}, neighborhood = ${e.neighborhood ?? null},
      tags = ${e.tags ?? null}, latitude = ${e.latitude ?? null},
      longitude = ${e.longitude ?? null}, eligibility_notes = ${e.eligibility_notes ?? null},
      application_status = ${e.application_status}, deadline_type = ${e.deadline_type},
      application_deadline = ${e.application_deadline ?? null},
      direct_next_step_url = ${e.direct_next_step_url ?? null},
      schedule_summary = ${e.schedule_summary}, delivery_format = ${e.delivery_format},
      compensation_summary = ${e.compensation_summary}, website_url = ${e.website_url},
      source_org_name = ${e.source_org_name}, source_url = ${e.source_url},
      last_verified_at = ${e.last_verified_at}, updated_at = now()
    WHERE id = ${entryId}
  `;
}

function publicSummary(
  eventType: string,
  candidate: NormalizedCandidateV1,
): string {
  const name = candidate.entry.program_name;
  if (eventType === "applications_opened")
    return `${name} is now accepting applications.`;
  if (eventType === "deadline_changed")
    return `${name} published a deadline update.`;
  return `${name} was newly verified from an official source.`;
}
