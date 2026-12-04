import type { Entry } from "@/lib/db/schema";
import type { SeedRecord } from "@/lib/seed/types";
import {
  normalizeCandidate,
  stableStringify,
  type CandidateClassification,
  type NormalizedCandidateV1,
  type SourceCandidateV2,
} from "./contracts";

export const MATERIAL_FIELDS = [
  "program_name",
  "organization_name",
  "description",
  "category",
  "stage_eligibility",
  "cost_classification",
  "borough",
  "neighborhood",
  "eligibility_notes",
  "application_status",
  "deadline_type",
  "application_deadline",
  "direct_next_step_url",
  "schedule_summary",
  "delivery_format",
  "compensation_summary",
  "website_url",
  "source_url",
] as const satisfies readonly (keyof SeedRecord)[];

export interface FieldChange {
  before: unknown;
  after: unknown;
}

export interface CandidateDiff {
  classification: CandidateClassification;
  changes: Record<string, FieldChange>;
}

export interface SourceCandidateDiff extends CandidateDiff {
  materialFields: string[];
}

/** Compares source facts without making publication claims. */
export function diffSourceCandidate(
  candidate: SourceCandidateV2 | null,
  previous: SourceCandidateV2 | null,
): SourceCandidateDiff {
  if (!candidate && !previous)
    throw new Error("At least one candidate is required.");
  if (!candidate)
    return { classification: "closed", changes: {}, materialFields: [] };
  if (!previous)
    return { classification: "new", changes: {}, materialFields: [] };
  if (
    candidate.sourceKey !== previous.sourceKey ||
    candidate.sourceKind !== previous.sourceKind
  ) {
    throw new Error("Cannot compare different source records.");
  }
  const changes: Record<string, FieldChange> = {};
  for (const field of new Set([
    ...Object.keys(previous.fields),
    ...Object.keys(candidate.fields),
  ])) {
    const before = previous.fields[field] ?? null;
    const after = candidate.fields[field] ?? null;
    if (stableStringify(before) !== stableStringify(after))
      changes[field] = { before, after };
  }
  const material =
    candidate.sourceKind === "jobs-nyc"
      ? new Set(["post_until", "pay"])
      : new Set(["cost"]);
  return {
    classification: Object.keys(changes).length ? "updated" : "no_change",
    changes,
    materialFields: Object.keys(changes).filter((field) => material.has(field)),
  };
}

export function diffCandidate(
  candidate: NormalizedCandidateV1,
  current: Entry | null,
): CandidateDiff {
  if (!current) return { classification: "new", changes: {} };
  const normalizedCurrent = normalizeCandidate({
    schemaVersion: 1,
    opportunityType:
      current.costClassification === "Paid" ? "paid_work" : "free_training",
    entry: entryToSeedRecord(current),
  });
  const changes: Record<string, FieldChange> = {};
  for (const field of MATERIAL_FIELDS) {
    const before = normalizedCurrent.entry[field] ?? null;
    const after = candidate.entry[field] ?? null;
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      changes[field] = { before, after };
    }
  }
  return {
    classification: Object.keys(changes).length ? "updated" : "no_change",
    changes,
  };
}

export function eventTypeForDiff(
  classification: CandidateClassification,
  changes: Record<string, FieldChange>,
): "newly_verified" | "applications_opened" | "deadline_changed" | null {
  if (classification === "new") return "newly_verified";
  if (classification !== "updated") return null;
  const status = changes.application_status;
  if (
    status &&
    (status.after === "Open" || status.after === "Rolling") &&
    status.before !== status.after
  ) {
    return "applications_opened";
  }
  if (changes.application_deadline || changes.deadline_type) {
    return "deadline_changed";
  }
  return "newly_verified";
}

export function entryToSeedRecord(entry: Entry): SeedRecord {
  return {
    program_name: entry.programName,
    organization_name: entry.organizationName,
    description: entry.description,
    category: entry.category as SeedRecord["category"],
    stage_eligibility:
      entry.stageEligibility as SeedRecord["stage_eligibility"],
    cost_classification:
      entry.costClassification as SeedRecord["cost_classification"],
    borough: entry.borough as SeedRecord["borough"],
    neighborhood: entry.neighborhood,
    tags: entry.tags,
    latitude: entry.latitude,
    longitude: entry.longitude,
    eligibility_notes: entry.eligibilityNotes,
    application_status:
      entry.applicationStatus as SeedRecord["application_status"],
    deadline_type: entry.deadlineType as SeedRecord["deadline_type"],
    application_deadline: entry.applicationDeadline?.toISOString() ?? null,
    direct_next_step_url: entry.directNextStepUrl,
    schedule_summary: entry.scheduleSummary,
    delivery_format: entry.deliveryFormat as SeedRecord["delivery_format"],
    compensation_summary: entry.compensationSummary,
    website_url: entry.websiteUrl,
    source_org_name: entry.sourceOrgName,
    source_url: entry.sourceUrl,
    last_verified_at: entry.lastVerifiedAt.toISOString(),
  };
}
