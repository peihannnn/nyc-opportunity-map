import type { SourceSnapshot } from "@/lib/db/schema";
import type { SeedRecord } from "@/lib/seed/types";
import {
  validateCandidate,
  type CandidateEvidence,
  type CandidateValidation,
  type NormalizedCandidateV1,
} from "../contracts";

const PAYLOAD_PATTERN =
  /<script\s+type=["']application\/json["']\s+data-opportunity-map=["']dycd-syep["']\s*>([\s\S]*?)<\/script>/i;

export function parseDycdSyepSnapshot(
  snapshot: Pick<SourceSnapshot, "body" | "fetchStatus" | "id">,
): CandidateValidation {
  if (snapshot.fetchStatus !== "captured" || !snapshot.body) {
    return { valid: false, errors: ["snapshot is not a captured document"] };
  }
  const match = snapshot.body.match(PAYLOAD_PATTERN);
  if (!match?.[1]) {
    return {
      valid: false,
      errors: ["DYCD SYEP opportunity payload is missing or ambiguous"],
    };
  }
  let payload: unknown;
  try {
    payload = JSON.parse(match[1]);
  } catch {
    return {
      valid: false,
      errors: ["DYCD SYEP opportunity payload is invalid JSON"],
    };
  }
  if (!isRecord(payload) || !isRecord(payload.entry)) {
    return {
      valid: false,
      errors: ["DYCD SYEP payload must contain one entry"],
    };
  }
  const candidate: NormalizedCandidateV1 = {
    schemaVersion: 1,
    opportunityType:
      payload.opportunityType as NormalizedCandidateV1["opportunityType"],
    entry: payload.entry as unknown as SeedRecord,
  };
  return validateCandidate(candidate, evidenceForEntry(payload.entry));
}

function evidenceForEntry(entry: Record<string, unknown>): CandidateEvidence {
  return Object.fromEntries(
    Object.entries(entry)
      .filter(
        ([, value]) =>
          value !== null &&
          value !== undefined &&
          value !== "" &&
          value !== "Not confirmed",
      )
      .map(([field, value]) => [
        field,
        {
          locator: `script[data-opportunity-map="dycd-syep"]#/${field}`,
          excerpt: excerpt(value),
        },
      ]),
  ) as CandidateEvidence;
}

function excerpt(value: unknown): string {
  const serialized = Array.isArray(value) ? value.join(", ") : String(value);
  return serialized.slice(0, 300);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
