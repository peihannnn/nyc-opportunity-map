import { describe, expect, it } from "vitest";

import {
  checkCase,
  emptyLabels,
  failureLog,
  scoreCase,
  summarize,
  validateLabel,
  type CaseRun,
  type EvalCase,
  type Label,
} from "./eval";
import {
  NOT_CONFIRMED,
  SOURCE_SPECS,
  type ExtractedField,
  type ExtractionResult,
} from "./extract";

const INPUTS = {
  minimum_qual_requirements:
    "Must be enrolled at an accredited college. Applicants must be at least 18 years old.",
  additional_information:
    "Residency in New York City is required within 90 days of hire.",
};

function labeledCase(overrides: Record<string, Label> = {}): EvalCase {
  const labels: Record<string, Label> = Object.fromEntries(
    Object.keys(SOURCE_SPECS["jobs-nyc"].fields).map((f) => [
      f,
      { status: "absent" as const },
    ]),
  );
  return {
    caseId: "jobs-nyc-1",
    sourceKind: "jobs-nyc",
    sourceKey: "1",
    inputs: INPUTS,
    labels: { ...labels, ...overrides },
  };
}

const stated = (value: string | number, evidence_quote: string): Label => ({
  status: "stated",
  value,
  evidence_quote,
});

function result(
  fields: Record<string, ExtractedField>,
  extra: Partial<ExtractionResult> = {},
): ExtractionResult {
  const all = Object.fromEntries(
    Object.keys(SOURCE_SPECS["jobs-nyc"].fields).map((f) => [
      f,
      fields[f] ?? NOT_CONFIRMED,
    ]),
  );
  return {
    promptVersion: 1,
    inputHash: "h",
    model: "test",
    fields: all,
    issues: [],
    usage: { inputTokens: 100, outputTokens: 10, costUsd: 0.01 },
    latencyMs: 400,
    calledModel: true,
    ...extra,
  };
}

const predicted = (
  value: string | number,
  evidence_quote: string,
): ExtractedField => ({ value, evidence_quote, source_field: "x" });

describe("checkCase", () => {
  it("accepts a fully labeled case", () => {
    expect(checkCase(labeledCase()).ready).toBe(true);
  });

  it("accepts a partly labeled case and lists only the labeled fields", () => {
    const c = labeledCase({ minimum_age: { status: "unlabeled" } });
    const r = checkCase(c);
    expect(r.ready).toBe(true);
    expect(r.ready && r.labeledFields).not.toContain("minimum_age");
    expect(r.ready && r.labeledFields).toContain("education_requirement");
  });

  it("does not score a case with nothing labeled", () => {
    const c = labeledCase();
    c.labels = emptyLabels("jobs-nyc");
    const r = checkCase(c);
    expect(r).toMatchObject({ ready: false });
    expect(r.ready === false && r.reason).toContain("no fields labeled");
  });

  it("still rejects a bad quote on a labeled field when others are unlabeled", () => {
    const c = labeledCase({
      minimum_age: { status: "unlabeled" },
      education_requirement: stated(
        "Degree",
        "this text is not in the posting",
      ),
    });
    expect(checkCase(c).ready).toBe(false);
  });

  it("rejects a stated label whose quote is not in the source text", () => {
    const r = checkCase(
      labeledCase({ minimum_age: stated(21, "at least 21 years old") }),
    );
    expect(r.ready === false && r.reason).toContain("not in the source");
  });

  it("matches label quotes after whitespace normalization", () => {
    const r = checkCase(
      labeledCase({ minimum_age: stated(18, "at least 18\n  years old") }),
    );
    expect(r.ready).toBe(true);
  });

  it("rejects malformed files without throwing", () => {
    expect(checkCase({ nonsense: true }).ready).toBe(false);
    expect(checkCase(null).ready).toBe(false);
  });

  it("template has every field unlabeled", () => {
    const t = emptyLabels("sbs-courses");
    expect(Object.keys(t)).toEqual(
      Object.keys(SOURCE_SPECS["sbs-courses"].fields),
    );
    expect(Object.values(t).every((l) => l.status === "unlabeled")).toBe(true);
  });
});

describe("scoreCase outcomes", () => {
  const outcomeFor = (c: EvalCase, r: ExtractionResult, field: string) =>
    scoreCase(c, r).find((o) => o.field === field)?.outcome;

  it("correct: typed value equals the label", () => {
    const c = labeledCase({ minimum_age: stated(18, "at least 18 years old") });
    const r = result({ minimum_age: predicted(18, "at least 18 years old") });
    expect(outcomeFor(c, r, "minimum_age")).toBe("correct");
  });

  it("wrong_value: typed value differs", () => {
    const c = labeledCase({ minimum_age: stated(18, "at least 18 years old") });
    const r = result({ minimum_age: predicted(19, "at least 18 years old") });
    expect(outcomeFor(c, r, "minimum_age")).toBe("wrong_value");
  });

  it("text fields are correct when they cite the same evidence, wording aside", () => {
    const c = labeledCase({
      education_requirement: stated(
        "college enrollment",
        "enrolled at an accredited college",
      ),
    });
    const r = result({
      education_requirement: predicted(
        "Currently enrolled in an accredited college",
        "Must be enrolled at an accredited college.",
      ),
    });
    expect(outcomeFor(c, r, "education_requirement")).toBe("correct");
  });

  it("text fields citing different evidence are wrong_value", () => {
    const c = labeledCase({
      education_requirement: stated("x", "enrolled at an accredited college"),
    });
    const r = result({
      education_requirement: predicted("y", "required within 90 days of hire"),
    });
    expect(outcomeFor(c, r, "education_requirement")).toBe("wrong_value");
  });

  it("missed_value vs downgraded_by_validator", () => {
    const c = labeledCase({ minimum_age: stated(18, "at least 18 years old") });
    expect(outcomeFor(c, result({}), "minimum_age")).toBe("missed_value");
    expect(
      outcomeFor(
        c,
        result(
          {},
          { issues: ["minimum_age: evidence quote not found in source"] },
        ),
        "minimum_age",
      ),
    ).toBe("downgraded_by_validator");
  });

  it("does not score unlabeled fields, even when the model answered them", () => {
    const c = labeledCase({ minimum_age: { status: "unlabeled" } });
    const outcomes = scoreCase(
      c,
      result({ minimum_age: predicted(18, "at least 18 years old") }),
    );
    expect(outcomes.map((o) => o.field)).not.toContain("minimum_age");
    expect(outcomes).toHaveLength(
      Object.keys(SOURCE_SPECS["jobs-nyc"].fields).length - 1,
    );
  });

  it("abstained vs hallucinated_value when the label is absent", () => {
    const c = labeledCase();
    expect(outcomeFor(c, result({}), "how_to_apply")).toBe("abstained");
    expect(
      outcomeFor(
        c,
        result({ how_to_apply: predicted("Apply online", "Apply online now") }),
        "how_to_apply",
      ),
    ).toBe("hallucinated_value");
  });
});

describe("summarize and failureLog", () => {
  function run(c: EvalCase, r: ExtractionResult): CaseRun {
    return { evalCase: c, result: r, outcomes: scoreCase(c, r) };
  }

  const c1 = labeledCase({ minimum_age: stated(18, "at least 18 years old") });
  const r1 = result({ minimum_age: predicted(18, "at least 18 years old") });
  const c2 = labeledCase({ minimum_age: stated(18, "at least 18 years old") });
  const r2 = result(
    { how_to_apply: predicted("Apply online", "Apply online now") },
    { issues: ["minimum_age: evidence quote not found in source"] },
  );
  const runs = [run(c1, r1), run(c2, r2)];

  it("computes accuracy, abstention, evidence validity, cost and latency", () => {
    const s = summarize(runs);
    expect(s.cases).toBe(2);
    // stated: 2 minimum_age labels, 1 correct.
    expect(s.statedAccuracy).toBe(0.5);
    // absent: 5 fields per case minus the age field = 4 absent per case = 8;
    // one hallucination (how_to_apply) in case 2.
    expect(s.abstentionAccuracy).toBeCloseTo(7 / 8);
    // proposals: 1 kept in r1, 1 kept (how_to_apply) in r2, 1 downgraded.
    expect(s.evidenceValidity).toBeCloseTo(2 / 3);
    expect(s.perField["jobs-nyc.minimum_age"]).toMatchObject({
      stated: 2,
      correct: 1,
      downgradedByValidator: 1,
    });
    expect(s.perField["jobs-nyc.how_to_apply"]).toMatchObject({
      absent: 2,
      hallucinated: 1,
    });
    expect(s.meanCostUsd).toBeCloseTo(0.01);
    expect(s.totalCostUsd).toBeCloseTo(0.02);
    expect(s.meanLatencyMs).toBe(400);
  });

  it("returns null metrics rather than NaN when there is nothing to measure", () => {
    const s = summarize([]);
    expect(s.statedAccuracy).toBeNull();
    expect(s.abstentionAccuracy).toBeNull();
    expect(s.evidenceValidity).toBeNull();
    expect(s.meanCostUsd).toBeNull();
    expect(s.meanLatencyMs).toBeNull();
  });

  it("cost is null when any price is unknown", () => {
    const unknown = result(
      {},
      { usage: { inputTokens: 1, outputTokens: 1, costUsd: null } },
    );
    expect(summarize([run(labeledCase(), unknown)]).totalCostUsd).toBeNull();
  });

  it("counts schema failures", () => {
    const failed = result(
      {},
      { issues: ["model output did not match the schema"] },
    );
    expect(summarize([run(labeledCase(), failed)]).schemaFailures).toBe(1);
  });

  it("failure log has one categorized entry per miss and none for passes", () => {
    const log = failureLog(runs);
    expect(log.map((f) => `${f.caseId}:${f.field}:${f.category}`)).toEqual([
      "jobs-nyc-1:minimum_age:downgraded_by_validator",
      "jobs-nyc-1:how_to_apply:hallucinated_value",
    ]);
    expect(log[0].issues).toEqual([
      "minimum_age: evidence quote not found in source",
    ]);
  });
});

describe("validateLabel", () => {
  const c = labeledCase();
  const SBS = {
    sourceKind: "sbs-courses" as const,
    inputs: { financial_aid_text: "Financial aid is available for students." },
  };

  it("accepts absent and unlabeled labels", () => {
    expect(validateLabel(c, "minimum_age", { status: "absent" })).toBeNull();
    expect(validateLabel(c, "minimum_age", { status: "unlabeled" })).toBeNull();
  });

  it("accepts a well-formed stated label of each kind", () => {
    expect(
      validateLabel(c, "minimum_age", stated(18, "at least 18 years old")),
    ).toBeNull();
    expect(
      validateLabel(
        SBS,
        "financial_aid_available",
        stated("yes", "Financial aid is available"),
      ),
    ).toBeNull();
    expect(
      validateLabel(
        c,
        "education_requirement",
        stated("College enrollment", "enrolled at an accredited college"),
      ),
    ).toBeNull();
  });

  it("rejects values of the wrong type or range", () => {
    expect(
      validateLabel(c, "minimum_age", stated("18", "at least 18 years old")),
    ).toContain("whole number");
    expect(
      validateLabel(c, "minimum_age", stated(40, "at least 18 years old")),
    ).toContain("between");
    expect(
      validateLabel(
        SBS,
        "financial_aid_available",
        stated("Yes", "Financial aid is available"),
      ),
    ).toContain('"yes" or "no"');
    expect(
      validateLabel(
        c,
        "education_requirement",
        stated(" ", "enrolled at an accredited college"),
      ),
    ).toContain("short phrase");
  });

  it("rejects short, missing, or unknown quotes and fields", () => {
    expect(validateLabel(c, "minimum_age", stated(18, "18"))).toContain(
      "at least 8",
    );
    expect(
      validateLabel(c, "minimum_age", stated(18, "must be 18 or older")),
    ).toContain("not in the source");
    expect(validateLabel(c, "not_a_field", { status: "absent" })).toContain(
      "not a field",
    );
  });
});
