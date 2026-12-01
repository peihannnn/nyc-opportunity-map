import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

import type { Entry, SourceRegistry } from "@/lib/db/schema";
import type { SeedRecord } from "@/lib/seed/types";
import { parseDycdSyepSnapshot } from "./adapters/dycd-syep";
import { captureOfficialSource } from "./capture";
import { fingerprintCandidate, validateCandidate } from "./contracts";
import { diffCandidate, eventTypeForDiff } from "./diff";

const baseline = fixture("dycd-syep-baseline.html");
const changed = fixture("dycd-syep-changed.html");
const ambiguous = fixture("dycd-syep-ambiguous.html");

describe("DYCD SYEP adapter contract", () => {
  it("parses the labeled baseline fixture with evidence for populated claims", () => {
    const result = parseDycdSyepSnapshot(snapshot(baseline));
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.candidate.entry.program_name).toContain("Synthetic");
    expect(result.evidence.application_status?.locator).toContain("dycd-syep");
  });

  it("parses a material deadline change", () => {
    const result = parseDycdSyepSnapshot(snapshot(changed));
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.candidate.entry.application_deadline).toBe(
      "2030-03-22T21:00:00.000Z",
    );
  });

  it("fails closed on ambiguous source content", () => {
    const result = parseDycdSyepSnapshot(snapshot(ambiguous));
    expect(result).toEqual({
      valid: false,
      errors: ["DYCD SYEP opportunity payload is missing or ambiguous"],
    });
  });
});

describe("candidate normalization and deterministic change detection", () => {
  it("fingerprints canonical equivalents identically", () => {
    const parsed = parseDycdSyepSnapshot(snapshot(baseline));
    expect(parsed.valid).toBe(true);
    if (!parsed.valid) return;
    const reordered = {
      ...parsed.candidate,
      entry: {
        ...parsed.candidate.entry,
        program_name: `  ${parsed.candidate.entry.program_name}  `,
        stage_eligibility: [
          ...parsed.candidate.entry.stage_eligibility,
        ].reverse(),
      },
    };
    const validated = validateCandidate(reordered, parsed.evidence);
    expect(validated.valid).toBe(true);
    if (!validated.valid) return;
    expect(fingerprintCandidate(validated.candidate)).toBe(parsed.fingerprint);
  });

  it("rejects contradictory paid-work classification", () => {
    const parsed = parseDycdSyepSnapshot(snapshot(baseline));
    expect(parsed.valid).toBe(true);
    if (!parsed.valid) return;
    const result = validateCandidate(
      {
        ...parsed.candidate,
        entry: { ...parsed.candidate.entry, cost_classification: "Free" },
      },
      parsed.evidence,
    );
    expect(result.valid).toBe(false);
    if (result.valid) return;
    expect(result.errors).toContain(
      "paid_work must use cost_classification Paid",
    );
  });

  it("classifies new, unchanged, and updated candidates deterministically", () => {
    const first = parseDycdSyepSnapshot(snapshot(baseline));
    const second = parseDycdSyepSnapshot(snapshot(changed));
    expect(first.valid && second.valid).toBe(true);
    if (!first.valid || !second.valid) return;
    expect(diffCandidate(first.candidate, null).classification).toBe("new");
    const current = candidateEntry(first.candidate.entry);
    expect(diffCandidate(first.candidate, current).classification).toBe(
      "no_change",
    );
    const update = diffCandidate(second.candidate, current);
    expect(update.classification).toBe("updated");
    expect(update.changes.application_deadline).toEqual({
      before: "2030-03-15T21:00:00.000Z",
      after: "2030-03-22T21:00:00.000Z",
    });
    expect(eventTypeForDiff(update.classification, update.changes)).toBe(
      "deadline_changed",
    );
  });
});

describe("safe source capture", () => {
  it("captures and hashes an active registered source without credentials", async () => {
    const fetcher = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        expect(init?.credentials).toBeUndefined();
        return new Response("verified source", {
          status: 200,
          headers: { "content-type": "text/html" },
        });
      },
    ) as typeof fetch;
    const result = await captureOfficialSource(source(), { fetcher });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.contentHash).toHaveLength(64);
    expect(result.body).toBe("verified source");
  });

  it("rejects unsafe redirects", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "http://127.0.0.1/private" },
        }),
    ) as typeof fetch;
    const result = await captureOfficialSource(source(), { fetcher });
    expect(result).toMatchObject({ ok: false, errorCode: "unsafe_redirect" });
  });

  it("enforces response-size limits", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response("too large", {
          status: 200,
          headers: { "content-type": "text/html", "content-length": "9" },
        }),
    ) as typeof fetch;
    const result = await captureOfficialSource(source(), {
      fetcher,
      maxBytes: 4,
    });
    expect(result).toMatchObject({
      ok: false,
      errorCode: "response_too_large",
    });
  });
});

function fixture(name: string): string {
  return readFileSync(
    resolve(process.cwd(), "data/fixtures/intelligence", name),
    "utf8",
  );
}

function snapshot(body: string) {
  return {
    id: "00000000-0000-4000-8000-000000000010",
    body,
    fetchStatus: "captured",
  };
}

function source(): SourceRegistry {
  return {
    id: "00000000-0000-4000-8000-000000000020",
    name: "Synthetic official source",
    adapterKey: "dycd-syep",
    canonicalUrl: "https://example.org/synthetic-source",
    active: true,
    reviewCadenceDays: 30,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function candidateEntry(entry: SeedRecord): Entry {
  return {
    id: "00000000-0000-4000-8000-000000000030",
    programName: entry.program_name,
    organizationName: entry.organization_name,
    description: entry.description,
    category: entry.category,
    stageEligibility: entry.stage_eligibility,
    costClassification: entry.cost_classification,
    borough: entry.borough,
    neighborhood: entry.neighborhood ?? null,
    tags: entry.tags ?? null,
    latitude: entry.latitude ?? null,
    longitude: entry.longitude ?? null,
    eligibilityNotes: entry.eligibility_notes ?? null,
    applicationStatus: entry.application_status,
    deadlineType: entry.deadline_type,
    applicationDeadline: entry.application_deadline
      ? new Date(entry.application_deadline)
      : null,
    directNextStepUrl: entry.direct_next_step_url ?? null,
    scheduleSummary: entry.schedule_summary,
    deliveryFormat: entry.delivery_format,
    compensationSummary: entry.compensation_summary,
    websiteUrl: entry.website_url,
    sourceOrgName: entry.source_org_name,
    sourceUrl: entry.source_url,
    lastVerifiedAt: new Date(entry.last_verified_at),
    hidden: false,
    retired: false,
    healthCheckStatus: null,
    healthCheckCode: null,
    healthLastOkAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}
