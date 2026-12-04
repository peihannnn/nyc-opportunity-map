import { createHash } from "node:crypto";

import type { SeedRecord } from "@/lib/seed/types";
import { validateSeedRecord } from "@/lib/seed/validate";

export const CANDIDATE_SCHEMA_VERSION = 1 as const;
export const SOURCE_CANDIDATE_SCHEMA_VERSION = 2 as const;
export type OpportunityType = "paid_work" | "free_training";
export type CandidateClassification =
  "new" | "updated" | "no_change" | "closed" | "invalid";
export type ReviewStatus = "pending" | "approved" | "rejected";

export interface FieldEvidence {
  locator: string;
  excerpt: string;
}

export interface NormalizedCandidateV1 {
  schemaVersion: typeof CANDIDATE_SCHEMA_VERSION;
  opportunityType: OpportunityType;
  entry: SeedRecord;
}

/** Source facts awaiting review and mapping to the public Entry contract. */
export interface SourceCandidateV2 {
  schemaVersion: typeof SOURCE_CANDIDATE_SCHEMA_VERSION;
  sourceKind: "jobs-nyc" | "sbs-courses";
  sourceKey: string;
  fields: Record<string, unknown>;
}

export function fingerprintSourceCandidate(
  candidate: SourceCandidateV2,
): string {
  return createHash("sha256").update(stableStringify(candidate)).digest("hex");
}

export type CandidateEvidence = Partial<
  Record<keyof SeedRecord, FieldEvidence>
>;

export type CandidateValidation =
  | {
      valid: true;
      candidate: NormalizedCandidateV1;
      evidence: CandidateEvidence;
      fingerprint: string;
    }
  | { valid: false; errors: string[] };

export function validateCandidate(
  input: unknown,
  evidenceInput: unknown,
): CandidateValidation {
  if (!isRecord(input)) {
    return { valid: false, errors: ["candidate must be an object"] };
  }
  const errors: string[] = [];
  if (input.schemaVersion !== CANDIDATE_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be ${CANDIDATE_SCHEMA_VERSION}`);
  }
  if (
    input.opportunityType !== "paid_work" &&
    input.opportunityType !== "free_training"
  ) {
    errors.push("opportunityType must be paid_work or free_training");
  }

  const entryResult = validateSeedRecord(input.entry);
  if (!entryResult.valid) errors.push(...entryResult.errors);
  const evidence = validateEvidence(evidenceInput, errors);

  if (entryResult.valid) {
    if (
      input.opportunityType === "paid_work" &&
      entryResult.data.cost_classification !== "Paid"
    ) {
      errors.push("paid_work must use cost_classification Paid");
    }
    if (
      input.opportunityType === "free_training" &&
      entryResult.data.cost_classification !== "Free"
    ) {
      errors.push("free_training must use cost_classification Free");
    }

    for (const [field, value] of Object.entries(entryResult.data)) {
      if (isPublishedValue(value) && !evidence[field as keyof SeedRecord]) {
        errors.push(`${field}: populated claims require source evidence`);
      }
    }
  }

  if (
    errors.length > 0 ||
    !entryResult.valid ||
    (input.opportunityType !== "paid_work" &&
      input.opportunityType !== "free_training")
  ) {
    return { valid: false, errors };
  }

  const candidate = normalizeCandidate({
    schemaVersion: CANDIDATE_SCHEMA_VERSION,
    opportunityType: input.opportunityType,
    entry: entryResult.data,
  });
  return {
    valid: true,
    candidate,
    evidence,
    fingerprint: fingerprintCandidate(candidate),
  };
}

export function normalizeCandidate(
  candidate: NormalizedCandidateV1,
): NormalizedCandidateV1 {
  const entry = { ...candidate.entry };
  for (const [key, value] of Object.entries(entry)) {
    if (typeof value === "string") {
      (entry as Record<string, unknown>)[key] = normalizeString(key, value);
    } else if (Array.isArray(value)) {
      (entry as Record<string, unknown>)[key] = [
        ...new Set(value.map((item) => item.trim()).filter(Boolean)),
      ].sort();
    }
  }
  return { ...candidate, entry };
}

export function fingerprintCandidate(candidate: NormalizedCandidateV1): string {
  return createHash("sha256").update(stableStringify(candidate)).digest("hex");
}

export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function validateEvidence(value: unknown, errors: string[]): CandidateEvidence {
  if (!isRecord(value)) {
    errors.push("evidence must be an object");
    return {};
  }
  const evidence: CandidateEvidence = {};
  for (const [field, item] of Object.entries(value)) {
    if (
      !isRecord(item) ||
      typeof item.locator !== "string" ||
      item.locator.trim() === "" ||
      typeof item.excerpt !== "string" ||
      item.excerpt.trim() === ""
    ) {
      errors.push(`${field}: evidence requires locator and excerpt`);
      continue;
    }
    evidence[field as keyof SeedRecord] = {
      locator: item.locator.trim(),
      excerpt: item.excerpt.trim().slice(0, 300),
    };
  }
  return evidence;
}

function normalizeString(field: string, value: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (field.endsWith("_url")) {
    const url = new URL(trimmed);
    url.hash = "";
    return url.toString();
  }
  if (field === "last_verified_at" || field === "application_deadline") {
    return new Date(trimmed).toISOString();
  }
  return trimmed;
}

function isPublishedValue(value: unknown): boolean {
  return (
    value !== null &&
    value !== undefined &&
    value !== "" &&
    value !== "Not confirmed" &&
    (!Array.isArray(value) || value.length > 0)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
