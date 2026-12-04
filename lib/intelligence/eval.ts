import { z } from "zod";

import {
  MAX_AGE,
  MIN_AGE,
  MIN_QUOTE_CHARS,
  NOT_CONFIRMED,
  SOURCE_SPECS,
  type ExtractedField,
  type ExtractionResult,
  type SourceKind,
} from "./extract";

/**
 * Scoring for the extraction eval. Pure functions: no network, no files.
 * Ground-truth labels are written by a human; nothing here creates them.
 */

// ----------------------------------------------------------------- labels ---

export const LabelSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("unlabeled") }),
  z.object({ status: z.literal("absent") }),
  z.object({
    status: z.literal("stated"),
    value: z.union([z.string().min(1), z.number()]),
    evidence_quote: z.string().min(1),
  }),
]);
export type Label = z.infer<typeof LabelSchema>;

export const EvalCaseSchema = z.object({
  caseId: z.string().min(1),
  sourceKind: z.enum(["jobs-nyc", "sbs-courses"]),
  sourceKey: z.string().min(1),
  /** Exact source text the extractor sees, keyed by input field. */
  inputs: z.record(z.string(), z.string()),
  labels: z.record(z.string(), LabelSchema),
});
export type EvalCase = z.infer<typeof EvalCaseSchema>;

function normalize(value: string): string {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim();
}

/**
 * Checks one label against its case: the field exists, the value fits the
 * field's type, and the quote appears in the source text. Returns a short,
 * human-readable problem, or null when the label is valid. Used by the eval
 * and by the local labeling tool, so both apply the same rules.
 */
export function validateLabel(
  evalCase: Pick<EvalCase, "sourceKind" | "inputs">,
  field: string,
  label: Label,
): string | null {
  const spec = SOURCE_SPECS[evalCase.sourceKind].fields[field];
  if (!spec) return `${field} is not a field of ${evalCase.sourceKind}`;
  if (label.status !== "stated") return null;
  const value = label.value;
  if (spec.kind === "age") {
    if (typeof value !== "number" || !Number.isInteger(value))
      return `${field}: value must be a whole number`;
    if (value < MIN_AGE || value > MAX_AGE)
      return `${field}: value must be between ${MIN_AGE} and ${MAX_AGE}`;
  } else if (spec.kind === "usd") {
    if (typeof value !== "number" || !(value > 0))
      return `${field}: value must be a positive number`;
  } else if (spec.kind === "yesno") {
    if (value !== "yes" && value !== "no")
      return `${field}: value must be "yes" or "no"`;
  } else if (typeof value !== "string" || !value.trim())
    return `${field}: value must be a short phrase`;
  const quote = normalize(label.evidence_quote);
  if (quote.length < MIN_QUOTE_CHARS)
    return `${field}: quote must be at least ${MIN_QUOTE_CHARS} characters`;
  const found = Object.values(evalCase.inputs).some((text) =>
    normalize(text).includes(quote),
  );
  if (!found) return `${field}: label quote is not in the source text (typo?)`;
  return null;
}

/** Template with every field unlabeled, written by the sampler. */
export function emptyLabels(sourceKind: SourceKind): Record<string, Label> {
  return Object.fromEntries(
    Object.keys(SOURCE_SPECS[sourceKind].fields).map((name) => [
      name,
      { status: "unlabeled" as const },
    ]),
  );
}

export type CaseReadiness =
  | { ready: true; evalCase: EvalCase; labeledFields: string[] }
  | { ready: false; caseId: string; reason: string };

/**
 * Decides whether a case can be scored. Fields left `unlabeled` are not scored
 * (so a labeler can cover only the fields that matter); every labeled field
 * must be valid, and at least one field must be labeled.
 */
export function checkCase(raw: unknown): CaseReadiness {
  const parsed = EvalCaseSchema.safeParse(raw);
  const id =
    (raw as { caseId?: unknown } | null)?.caseId &&
    typeof (raw as { caseId: unknown }).caseId === "string"
      ? (raw as { caseId: string }).caseId
      : "(unknown case)";
  if (!parsed.success)
    return {
      ready: false,
      caseId: id,
      reason: `invalid case file: ${parsed.error.issues[0]?.message ?? "unknown"}`,
    };
  const evalCase = parsed.data;
  const expected = Object.keys(SOURCE_SPECS[evalCase.sourceKind].fields);
  const labeledFields: string[] = [];
  for (const field of expected) {
    const label = evalCase.labels[field];
    if (!label)
      return { ready: false, caseId: id, reason: `missing label ${field}` };
    if (label.status === "unlabeled") continue;
    labeledFields.push(field);
    const problem = validateLabel(evalCase, field, label);
    if (problem) return { ready: false, caseId: id, reason: problem };
  }
  if (labeledFields.length === 0)
    return { ready: false, caseId: id, reason: "no fields labeled yet" };
  return { ready: true, evalCase, labeledFields };
}

// ---------------------------------------------------------------- scoring ---

export type Outcome =
  /** label stated, prediction matches */
  | "correct"
  /** label stated, prediction is a different value or different evidence */
  | "wrong_value"
  /** label stated, model abstained or proposed nothing */
  | "missed_value"
  /** label stated, model proposed a value but the quote check removed it */
  | "downgraded_by_validator"
  /** label absent, model abstained (correct) */
  | "abstained"
  /** label absent, model produced a value anyway */
  | "hallucinated_value";

export interface FieldOutcome {
  field: string;
  outcome: Outcome;
  label: Label;
  predicted: ExtractedField;
}

/** Typed fields must match exactly; text fields must cite the same evidence. */
function matches(
  kind: "text" | "age" | "usd" | "yesno",
  label: Extract<Label, { status: "stated" }>,
  predicted: Exclude<ExtractedField, typeof NOT_CONFIRMED>,
): boolean {
  if (kind === "text") {
    const a = normalize(label.evidence_quote);
    const b = normalize(predicted.evidence_quote);
    return a.includes(b) || b.includes(a);
  }
  return predicted.value === label.value;
}

export function scoreCase(
  evalCase: EvalCase,
  result: ExtractionResult,
): FieldOutcome[] {
  const specs = SOURCE_SPECS[evalCase.sourceKind].fields;
  // Unlabeled fields have no ground truth, so they are not scored at all.
  const labeled = Object.entries(specs).filter(
    ([field]) =>
      (evalCase.labels[field]?.status ?? "unlabeled") !== "unlabeled",
  );
  return labeled.map(([field, spec]) => {
    const label = evalCase.labels[field] as Label;
    const predicted = result.fields[field] ?? NOT_CONFIRMED;
    const downgraded = result.issues.some((issue) =>
      issue.startsWith(`${field}:`),
    );
    let outcome: Outcome;
    if (label.status === "stated") {
      if (predicted !== NOT_CONFIRMED)
        outcome = matches(spec.kind, label, predicted)
          ? "correct"
          : "wrong_value";
      else outcome = downgraded ? "downgraded_by_validator" : "missed_value";
    } else {
      outcome =
        predicted === NOT_CONFIRMED ? "abstained" : "hallucinated_value";
    }
    return { field, outcome, label, predicted };
  });
}

export interface FieldTally {
  stated: number;
  correct: number;
  wrongValue: number;
  missed: number;
  downgradedByValidator: number;
  absent: number;
  abstained: number;
  hallucinated: number;
}

export interface CaseRun {
  evalCase: EvalCase;
  result: ExtractionResult;
  outcomes: FieldOutcome[];
}

export interface EvalSummary {
  cases: number;
  /** correct / labeled-stated, across all fields. null when none are stated. */
  statedAccuracy: number | null;
  /** abstained / labeled-absent. null when none are absent. */
  abstentionAccuracy: number | null;
  /**
   * Of the values the model proposed, the share that survived the quote check.
   * Measured before validation, so it shows how often the model misquotes.
   */
  evidenceValidity: number | null;
  schemaFailures: number;
  perField: Record<string, FieldTally>;
  meanCostUsd: number | null;
  totalCostUsd: number | null;
  meanLatencyMs: number | null;
}

const SCHEMA_ISSUE = "model output did not match the schema";

function ratio(n: number, d: number): number | null {
  return d === 0 ? null : n / d;
}

export function summarize(runs: CaseRun[]): EvalSummary {
  const perField: Record<string, FieldTally> = {};
  let stated = 0;
  let correct = 0;
  let absent = 0;
  let abstained = 0;
  let kept = 0;
  let downgraded = 0;
  let schemaFailures = 0;
  const costs: number[] = [];
  let unknownCost = false;
  const latencies: number[] = [];

  for (const run of runs) {
    if (run.result.issues.includes(SCHEMA_ISSUE)) schemaFailures++;
    if (run.result.calledModel) {
      latencies.push(run.result.latencyMs);
      const cost = run.result.usage?.costUsd;
      if (cost == null) unknownCost = true;
      else costs.push(cost);
    }
    for (const o of run.outcomes) {
      const key = `${run.evalCase.sourceKind}.${o.field}`;
      const t = (perField[key] ??= {
        stated: 0,
        correct: 0,
        wrongValue: 0,
        missed: 0,
        downgradedByValidator: 0,
        absent: 0,
        abstained: 0,
        hallucinated: 0,
      });
      if (o.predicted !== NOT_CONFIRMED) kept++;
      // A validator issue on a field means the model proposed a value that
      // the quote check removed.
      if (run.result.issues.some((i) => i.startsWith(`${o.field}:`)))
        downgraded++;
      if (o.label.status === "stated") {
        stated++;
        t.stated++;
        if (o.outcome === "correct") {
          correct++;
          t.correct++;
        } else if (o.outcome === "wrong_value") t.wrongValue++;
        else if (o.outcome === "missed_value") t.missed++;
        else t.downgradedByValidator++;
      } else {
        absent++;
        t.absent++;
        if (o.outcome === "abstained") {
          abstained++;
          t.abstained++;
        } else t.hallucinated++;
      }
    }
  }

  const total = costs.reduce((a, b) => a + b, 0);
  return {
    cases: runs.length,
    statedAccuracy: ratio(correct, stated),
    abstentionAccuracy: ratio(abstained, absent),
    evidenceValidity: ratio(kept, kept + downgraded),
    schemaFailures,
    perField,
    meanCostUsd:
      unknownCost || costs.length === 0 ? null : total / costs.length,
    totalCostUsd: unknownCost ? null : total,
    meanLatencyMs:
      latencies.length === 0
        ? null
        : latencies.reduce((a, b) => a + b, 0) / latencies.length,
  };
}

export interface FailureEntry {
  caseId: string;
  field: string;
  category: Exclude<Outcome, "correct" | "abstained">;
  expected: Label;
  predicted: ExtractedField;
  issues: string[];
}

/** One entry per miss, with a category, for error analysis. */
export function failureLog(runs: CaseRun[]): FailureEntry[] {
  return runs.flatMap((run) =>
    run.outcomes
      .filter((o) => o.outcome !== "correct" && o.outcome !== "abstained")
      .map((o) => ({
        caseId: run.evalCase.caseId,
        field: o.field,
        category: o.outcome as FailureEntry["category"],
        expected: o.label,
        predicted: o.predicted,
        issues: run.result.issues.filter((i) => i.startsWith(`${o.field}:`)),
      })),
  );
}
