import "server-only";

import { and, desc, eq, ne } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  entries,
  opportunityCandidates,
  opportunityEvents,
  sourceRegistry,
  sourceSnapshots,
} from "@/lib/db/schema";

export interface PublicPulseEvent {
  id: string;
  entryId: string;
  eventType:
    | "newly_verified"
    | "applications_opened"
    | "deadline_changed"
    | "closing_soon";
  publicSummary: string;
  changedFields: Record<string, unknown>;
  evidenceDate: Date;
  sourceName: string;
  approvedAt: Date;
  programName: string;
  organizationName: string;
  applicationStatus: string;
  deadline: Date | null;
  compensation: string;
  deliveryFormat: string;
}

export async function getPublicPulseEvents(
  limit = 8,
  now = new Date(),
): Promise<PublicPulseEvent[]> {
  const rows = await db
    .select({
      id: opportunityEvents.id,
      entryId: entries.id,
      eventType: opportunityEvents.eventType,
      publicSummary: opportunityEvents.publicSummary,
      changedFields: opportunityEvents.changedFields,
      evidenceDate: opportunityEvents.evidenceDate,
      sourceName: opportunityEvents.sourceName,
      approvedAt: opportunityEvents.approvedAt,
      programName: entries.programName,
      organizationName: entries.organizationName,
      applicationStatus: entries.applicationStatus,
      deadline: entries.applicationDeadline,
      compensation: entries.compensationSummary,
      deliveryFormat: entries.deliveryFormat,
    })
    .from(opportunityEvents)
    .innerJoin(entries, eq(opportunityEvents.entryId, entries.id))
    .where(
      and(
        eq(entries.hidden, false),
        eq(entries.retired, false),
        ne(entries.applicationStatus, "Closed"),
      ),
    )
    .orderBy(desc(opportunityEvents.approvedAt))
    .limit(limit);

  const publicRows = rows.map((row) => ({
    ...row,
    eventType: row.eventType as PublicPulseEvent["eventType"],
  }));
  const closingThreshold = new Date(now.getTime() + 14 * 86_400_000);
  const closing = publicRows
    .filter(
      (row) =>
        row.deadline &&
        row.deadline >= now &&
        row.deadline <= closingThreshold &&
        (row.applicationStatus === "Open" ||
          row.applicationStatus === "Rolling"),
    )
    .map((row) => ({
      ...row,
      id: `${row.id}:closing`,
      eventType: "closing_soon" as const,
      publicSummary: `${row.programName} has a confirmed deadline within 14 days.`,
    }));
  return [...closing, ...publicRows].slice(0, limit);
}

export async function getCandidateQueue() {
  return db
    .select({
      id: opportunityCandidates.id,
      classification: opportunityCandidates.classification,
      reviewStatus: opportunityCandidates.reviewStatus,
      normalizedData: opportunityCandidates.normalizedData,
      validationErrors: opportunityCandidates.validationErrors,
      createdAt: opportunityCandidates.createdAt,
      sourceName: sourceRegistry.name,
      capturedAt: sourceSnapshots.capturedAt,
    })
    .from(opportunityCandidates)
    .innerJoin(
      sourceSnapshots,
      eq(opportunityCandidates.snapshotId, sourceSnapshots.id),
    )
    .innerJoin(sourceRegistry, eq(sourceSnapshots.sourceId, sourceRegistry.id))
    .orderBy(desc(opportunityCandidates.createdAt));
}

export async function getCandidateReview(id: string) {
  const rows = await db
    .select({
      candidate: opportunityCandidates,
      snapshot: sourceSnapshots,
      source: sourceRegistry,
    })
    .from(opportunityCandidates)
    .innerJoin(
      sourceSnapshots,
      eq(opportunityCandidates.snapshotId, sourceSnapshots.id),
    )
    .innerJoin(sourceRegistry, eq(sourceSnapshots.sourceId, sourceRegistry.id))
    .where(eq(opportunityCandidates.id, id))
    .limit(1);
  return rows[0] ?? null;
}
