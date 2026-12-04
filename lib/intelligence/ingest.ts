import { createHash } from "node:crypto";

import {
  opportunityCandidates,
  type Entry,
  type OpportunityCandidate,
  type SourceSnapshot,
} from "@/lib/db/schema";
import type { CandidateValidation } from "./contracts";
import { diffCandidate } from "./diff";
import type { IntelligenceDb } from "./capture";

export type SnapshotAdapter = (
  snapshot: Pick<SourceSnapshot, "body" | "fetchStatus" | "id">,
) => CandidateValidation;

export async function createCandidateFromSnapshot(
  db: IntelligenceDb,
  snapshot: SourceSnapshot,
  currentEntry: Entry | null,
  adapter: SnapshotAdapter,
): Promise<OpportunityCandidate> {
  const parsed = adapter(snapshot);
  if (!parsed.valid) {
    const invalidFingerprint = createHash("sha256")
      .update(`${snapshot.id}:${parsed.errors.join("|")}`)
      .digest("hex");
    const inserted = await db
      .insert(opportunityCandidates)
      .values({
        snapshotId: snapshot.id,
        matchedEntryId: currentEntry?.id ?? null,
        baseEntryUpdatedAt: currentEntry?.updatedAt ?? null,
        classification: "invalid",
        normalizedFingerprint: invalidFingerprint,
        normalizedData: { schemaVersion: 1 },
        evidence: {},
        fieldDiff: {},
        validationErrors: parsed.errors,
      })
      .onConflictDoNothing()
      .returning();
    if (inserted[0]) return inserted[0];
    throw new Error("Invalid candidate already exists for this snapshot.");
  }

  const diff = diffCandidate(parsed.candidate, currentEntry);
  const inserted = await db
    .insert(opportunityCandidates)
    .values({
      snapshotId: snapshot.id,
      matchedEntryId: currentEntry?.id ?? null,
      baseEntryUpdatedAt: currentEntry?.updatedAt ?? null,
      classification: diff.classification,
      normalizedFingerprint: parsed.fingerprint,
      normalizedData: parsed.candidate as unknown as Record<string, unknown>,
      evidence: parsed.evidence as unknown as Record<string, unknown>,
      fieldDiff: diff.changes,
      validationErrors: [],
    })
    .onConflictDoNothing()
    .returning();
  if (!inserted[0]) {
    throw new Error(
      "Candidate already exists for this snapshot and fingerprint.",
    );
  }
  return inserted[0];
}
