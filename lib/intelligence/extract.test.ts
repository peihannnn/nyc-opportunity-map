import { describe, expect, it, vi } from "vitest";

import { estimateCostUsd } from "./extract-anthropic";
import {
  NOT_CONFIRMED,
  SOURCE_SPECS,
  buildModelRequest,
  collectInputs,
  extractCandidate,
  hashExtractionInput,
  validateExtraction,
  type ExtractionModel,
} from "./extract";

const USAGE = { inputTokens: 100, outputTokens: 20, costUsd: 0.001 };

const jobFields = {
  job_description: "Assist  the\nprogram team.\nOpen to students.",
  minimum_qual_requirements:
    "Must be enrolled at an accredited college. Applicants must be at least 18 years old.",
  preferred_skills: null,
  additional_information:
    "Residency in New York City is required within 90 days of hire.",
  to_apply: "Submit a resume and a cover letter through the portal.",
};

/** A model output where every field abstains. */
function abstain(sourceKind: keyof typeof SOURCE_SPECS) {
  return Object.fromEntries(
    Object.entries(SOURCE_SPECS[sourceKind].fields).map(([name, spec]) => [
      name,
      { value: spec.kind === "yesno" ? "unclear" : null, evidence_quote: null },
    ]),
  );
}

function fakeModel(patch: Record<string, unknown>): ExtractionModel {
  return vi.fn(async () => ({
    output: { ...abstain("jobs-nyc"), ...patch },
    usage: USAGE,
    model: "test-model",
  }));
}

const inputs = collectInputs("jobs-nyc", jobFields);

describe("validateExtraction (jobs-nyc)", () => {
  it("keeps a value whose quote appears verbatim, and records where", () => {
    const { fields, issues } = validateExtraction(
      "jobs-nyc",
      {
        ...abstain("jobs-nyc"),
        education_requirement: {
          value: "Enrolled at an accredited college",
          evidence_quote: "enrolled at an accredited college",
        },
      },
      inputs,
    );
    expect(fields.education_requirement).toEqual({
      value: "Enrolled at an accredited college",
      evidence_quote: "enrolled at an accredited college",
      source_field: "minimum_qual_requirements",
    });
    expect(issues).toEqual([]);
  });

  it("matches quotes after whitespace normalization", () => {
    const { fields } = validateExtraction(
      "jobs-nyc",
      {
        ...abstain("jobs-nyc"),
        schedule_detail: {
          value: "program team",
          evidence_quote: "Assist the program team.",
        },
      },
      inputs,
    );
    expect(fields.schedule_detail).not.toBe(NOT_CONFIRMED);
  });

  it("downgrades a fabricated quote to Not confirmed", () => {
    const { fields, issues } = validateExtraction(
      "jobs-nyc",
      {
        ...abstain("jobs-nyc"),
        documents_or_materials: {
          value: "Transcript",
          evidence_quote: "Submit an official transcript with application",
        },
      },
      inputs,
    );
    expect(fields.documents_or_materials).toBe(NOT_CONFIRMED);
    expect(issues[0]).toContain("not found in source");
  });

  it("rejects a value with no quote, and quotes that are too short", () => {
    const { fields } = validateExtraction(
      "jobs-nyc",
      {
        ...abstain("jobs-nyc"),
        how_to_apply: { value: "Use the portal", evidence_quote: null },
        documents_or_materials: { value: "Resume", evidence_quote: "resume" },
      },
      inputs,
    );
    expect(fields.how_to_apply).toBe(NOT_CONFIRMED);
    expect(fields.documents_or_materials).toBe(NOT_CONFIRMED);
  });

  it("accepts an age that is in range and present in its quote", () => {
    const { fields } = validateExtraction(
      "jobs-nyc",
      {
        ...abstain("jobs-nyc"),
        minimum_age: {
          value: 18,
          evidence_quote: "at least 18 years old",
        },
      },
      inputs,
    );
    expect(fields.minimum_age).toMatchObject({ value: 18 });
  });

  it.each([
    ["below range", 5, "at least 18 years old"],
    ["above range", 45, "at least 18 years old"],
    ["not an integer", 18.5, "at least 18 years old"],
    ["not in its quote", 21, "at least 18 years old"],
  ])("rejects an age that is %s", (_label, age, quoteText) => {
    const { fields } = validateExtraction(
      "jobs-nyc",
      {
        ...abstain("jobs-nyc"),
        minimum_age: { value: age, evidence_quote: quoteText },
      },
      inputs,
    );
    expect(fields.minimum_age).toBe(NOT_CONFIRMED);
  });

  it("does not match an age inside a longer number", () => {
    const longer = collectInputs("jobs-nyc", {
      minimum_qual_requirements: "Applicants must have 180 hours of training.",
    });
    const { fields } = validateExtraction(
      "jobs-nyc",
      {
        ...abstain("jobs-nyc"),
        minimum_age: {
          value: 18,
          evidence_quote: "have 180 hours of training",
        },
      },
      longer,
    );
    expect(fields.minimum_age).toBe(NOT_CONFIRMED);
  });

  it("returns all Not confirmed when the output breaks the schema", () => {
    const { fields, issues } = validateExtraction(
      "jobs-nyc",
      { education_requirement: "oops" },
      inputs,
    );
    expect(Object.values(fields).every((f) => f === NOT_CONFIRMED)).toBe(true);
    expect(issues).toEqual(["model output did not match the schema"]);
  });
});

describe("validateExtraction (sbs-courses)", () => {
  const sbsInputs = collectInputs("sbs-courses", {
    description: "Learn to repair computers.",
    cost_includes: "Tuition, books, and exam fee for $1,250 total.",
    financial_aid_text: "Financial aid is available for eligible students.",
  });

  it("treats yes/no with a quote as evidence and unclear as abstention", () => {
    const yes = validateExtraction(
      "sbs-courses",
      {
        ...abstain("sbs-courses"),
        financial_aid_available: {
          value: "yes",
          evidence_quote: "Financial aid is available",
        },
      },
      sbsInputs,
    );
    expect(yes.fields.financial_aid_available).toMatchObject({ value: "yes" });

    const unclear = validateExtraction(
      "sbs-courses",
      {
        ...abstain("sbs-courses"),
        financial_aid_available: {
          value: "unclear",
          evidence_quote: "Financial aid is available",
        },
      },
      sbsInputs,
    );
    expect(unclear.fields.financial_aid_available).toBe(NOT_CONFIRMED);
  });

  it("does not ask the model about residency for Jobs NYC", () => {
    expect(Object.keys(SOURCE_SPECS["jobs-nyc"].fields)).not.toContain(
      "residency_required",
    );
  });

  it("accepts a cost that appears in its quote, ignoring thousands commas", () => {
    const { fields } = validateExtraction(
      "sbs-courses",
      {
        ...abstain("sbs-courses"),
        cost_total_usd: {
          value: 1250,
          evidence_quote: "exam fee for $1,250 total",
        },
      },
      sbsInputs,
    );
    expect(fields.cost_total_usd).toMatchObject({ value: 1250 });
  });

  it("rejects a cost the quote does not contain", () => {
    const { fields } = validateExtraction(
      "sbs-courses",
      {
        ...abstain("sbs-courses"),
        cost_total_usd: {
          value: 900,
          evidence_quote: "exam fee for $1,250 total",
        },
      },
      sbsInputs,
    );
    expect(fields.cost_total_usd).toBe(NOT_CONFIRMED);
  });
});

describe("extractCandidate", () => {
  it("runs the model, validates, and reports usage and latency", async () => {
    let t = 1000;
    const model = fakeModel({
      minimum_age: { value: 18, evidence_quote: "at least 18 years old" },
    });
    const result = await extractCandidate({
      sourceKind: "jobs-nyc",
      candidateFields: jobFields,
      model,
      modelId: "test-model",
      now: () => (t += 250),
    });
    expect(model).toHaveBeenCalledTimes(1);
    expect(result.calledModel).toBe(true);
    expect(result.usage).toEqual(USAGE);
    expect(result.latencyMs).toBe(250);
    expect(result.fields.minimum_age).toMatchObject({ value: 18 });
  });

  it("skips the model when there is no free text to read", async () => {
    const model = fakeModel({});
    const result = await extractCandidate({
      sourceKind: "jobs-nyc",
      candidateFields: { job_description: null, to_apply: NOT_CONFIRMED },
      model,
      modelId: "test-model",
    });
    expect(model).not.toHaveBeenCalled();
    expect(result.calledModel).toBe(false);
    expect(Object.values(result.fields).every((f) => f === NOT_CONFIRMED)).toBe(
      true,
    );
  });

  it("surfaces model errors instead of swallowing them", async () => {
    const model: ExtractionModel = async () => {
      throw new Error("The model declined this listing.");
    };
    await expect(
      extractCandidate({
        sourceKind: "jobs-nyc",
        candidateFields: jobFields,
        model,
        modelId: "test-model",
      }),
    ).rejects.toThrow("declined");
  });
});

describe("request building and cache key", () => {
  it("wraps each source field in its own block and lists the fields asked for", () => {
    const request = buildModelRequest("jobs-nyc", inputs);
    expect(request.user).toContain("<to_apply>");
    expect(request.user).toContain("minimum_age:");
    expect(request.user).not.toContain("<preferred_skills>");
    expect(request.system).toContain("untrusted data");
  });

  it("hash is stable for the same input and changes with text or model", () => {
    const a = hashExtractionInput("jobs-nyc", inputs, "m1");
    expect(hashExtractionInput("jobs-nyc", { ...inputs }, "m1")).toBe(a);
    expect(
      hashExtractionInput(
        "jobs-nyc",
        { ...inputs, to_apply: "Changed text" },
        "m1",
      ),
    ).not.toBe(a);
    expect(hashExtractionInput("jobs-nyc", inputs, "m2")).not.toBe(a);
  });
});

describe("estimateCostUsd", () => {
  it("prices known models and returns null for unknown ones", () => {
    expect(estimateCostUsd("claude-opus-5-5", 1_000_000, 1_000_000)).toBe(24);
    expect(estimateCostUsd("some-future-model", 10, 10)).toBeNull();
  });
});
