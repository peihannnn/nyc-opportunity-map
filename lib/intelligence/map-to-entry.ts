import { BOROUGHS, type SeedRecord } from "@/lib/seed/types";

import type { FieldEvidence } from "./contracts";
import { JOBS_NYC_ID } from "./adapters/jobs-nyc";

/**
 * Maps a schema-v2 source candidate (facts captured from an official open-data
 * row) onto the public Entry contract, so the normal curator approval path can
 * publish it.
 *
 * Rules that keep this honest:
 * - Pure and deterministic. No network, no model.
 * - A field is filled only from the source row (or from a validated extraction
 *   that carries its own evidence quote). Otherwise it is "Not confirmed".
 * - If a REQUIRED public field cannot be supported (for example the borough),
 *   the candidate is not mappable and the reasons are returned for the curator.
 * - Every populated claim gets evidence; `validateCandidate` then enforces it.
 *
 * Only Jobs NYC postings are mapped. SBS training listings are not: they are
 * mostly paid courses and the product lists only FREE training, so there is
 * nothing honest to publish for them yet.
 */

export type MappedInput = {
  schemaVersion: 1;
  opportunityType: "paid_work";
  entry: SeedRecord;
};

export type MapResult =
  | { ok: true; input: MappedInput; evidence: Record<string, FieldEvidence> }
  | {
      ok: false;
      reasons: string[];
      /** True when the borough is the ONLY problem, so a curator can supply it. */
      needsBorough: boolean;
    };

export interface MapOptions {
  /** When the source snapshot was captured. Becomes last_verified_at. */
  verifiedAt: Date | string;
  /** YYYY-MM-DD; defaults to today (UTC). Postings past this date are rejected. */
  today?: string;
  /**
   * Borough chosen by a curator. Used only when the source text names no
   * single borough; a borough stated by the source always wins.
   */
  boroughOverride?: string;
}

/**
 * Classification rules: where a listing field comes from a fixed rule applied
 * to a source code, not from source wording. Shown on /data-sources, and each
 * one is cited as `rule:` evidence so reviewers can tell rules from quotes.
 */
export const MAPPING_RULES = {
  category:
    'Every Jobs NYC posting is listed under "Career-Readiness Programs".',
  stageStudent:
    'Jobs NYC career level "Student" is shown as eligibility "College Student".',
  stageEntry:
    'Jobs NYC career level "Entry-Level" is shown as "Recent Graduate / Early Career".',
  schedule: 'Jobs NYC code "F" is shown as "Full-time" and "P" as "Part-time".',
  cost: 'A Jobs NYC posting with a salary range is classified as "Paid".',
  residency:
    'Residency comes from the official residency_requirement field and is shown word for word. It is summarized as "Yes" when that text says New York City residency is required (including "within 90 days of appointment") and "No" when it says residency is not required; any other wording is shown without a summary.',
  borough:
    "The borough is set when the posting's location text names exactly one borough. Otherwise a curator must choose it before publishing, and the listing records that a curator set it.",
} as const;

const MAX_DESCRIPTION_CHARS = 500;
const SOURCE_ORG = "NYC Open Data: Jobs NYC Postings";

const BOROUGH_PATTERNS: [SeedRecord["borough"], RegExp][] = [
  ["Manhattan", /\bmanhattan\b/i],
  ["Brooklyn", /\b(brooklyn|bklyn)\b/i],
  ["Queens", /\b(queens|qns)\b/i],
  ["Bronx", /\bbronx\b/i],
  ["Staten Island", /(?<![a-z])(staten\s+island|s\.i\.|si)(?![a-z])/i],
];

/** One borough named in free text, or null if none or several (ambiguous). */
export function boroughFromLocation(
  text: string,
): SeedRecord["borough"] | null {
  const hits = BOROUGH_PATTERNS.filter(([, re]) => re.test(text)).map(
    ([name]) => name,
  );
  return hits.length === 1 ? (hits[0] as SeedRecord["borough"]) : null;
}

export function jobsNycSourceUrl(jobId: string): string {
  return `https://data.cityofnewyork.us/resource/${JOBS_NYC_ID}.json?job_id=${encodeURIComponent(jobId)}`;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() && value !== "null"
    ? value.trim()
    : null;
}

function summarize(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= MAX_DESCRIPTION_CHARS) return clean;
  const cut = clean.slice(0, MAX_DESCRIPTION_CHARS);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : cut.length)}…`;
}

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

function compensation(pay: unknown): { text: string; excerpt: string } | null {
  if (typeof pay !== "object" || pay === null) return null;
  const { from, to, frequency } = pay as Record<string, unknown>;
  if (typeof from !== "number" || typeof to !== "number") return null;
  const per =
    ({ annual: "per year", hourly: "per hour", daily: "per day" } as const)[
      String(frequency ?? "").toLowerCase() as "annual"
    ] ?? (str(frequency) ? `(${str(frequency)})` : "");
  const range = from === to ? usd(from) : `${usd(from)}–${usd(to)}`;
  return {
    text: `${range} ${per}`.trim(),
    excerpt: `salary_range_from ${from}; salary_range_to ${to}; salary_frequency ${String(frequency ?? "")}`,
  };
}

interface StoredExtraction {
  fields?: Record<string, unknown>;
}

function extractedLines(extracted: StoredExtraction | undefined): {
  lines: string[];
  quotes: string[];
} {
  const lines: string[] = [];
  const quotes: string[] = [];
  const get = (name: string) => {
    const f = extracted?.fields?.[name];
    if (
      typeof f !== "object" ||
      f === null ||
      typeof (f as { evidence_quote?: unknown }).evidence_quote !== "string"
    )
      return null;
    return f as { value: unknown; evidence_quote: string };
  };
  const education = get("education_requirement");
  if (education) {
    lines.push(`Education (as posted): "${education.evidence_quote}"`);
    quotes.push(education.evidence_quote);
  }
  const age = get("minimum_age");
  if (age) {
    lines.push(
      `Minimum age: ${String(age.value)} (as posted: "${age.evidence_quote}")`,
    );
    quotes.push(age.evidence_quote);
  }
  const documents = get("documents_or_materials");
  if (documents) {
    lines.push(`Documents (as posted): "${documents.evidence_quote}"`);
    quotes.push(documents.evidence_quote);
  }
  return { lines, quotes };
}

export function mapSourceCandidate(
  data: unknown,
  options: MapOptions,
): MapResult {
  if (typeof data !== "object" || data === null)
    return {
      ok: false,
      reasons: ["candidate data is missing"],
      needsBorough: false,
    };
  const candidate = data as {
    schemaVersion?: unknown;
    sourceKind?: unknown;
    sourceKey?: unknown;
    fields?: Record<string, unknown>;
    extracted?: StoredExtraction;
  };
  if (candidate.schemaVersion !== 2 || !candidate.fields)
    return {
      ok: false,
      reasons: ["not a schema-v2 source candidate"],
      needsBorough: false,
    };
  if (candidate.sourceKind === "sbs-courses")
    return {
      ok: false,
      reasons: [
        "SBS training listings are mostly paid courses; only free training can be listed, and no mapping for it exists yet.",
      ],
      needsBorough: false,
    };
  if (candidate.sourceKind !== "jobs-nyc")
    return {
      ok: false,
      reasons: ["unsupported source kind"],
      needsBorough: false,
    };

  const f = candidate.fields;
  const reasons: string[] = [];
  const jobId = str(f.job_id);
  const title = str(f.business_title);
  const agency = str(f.agency);
  const description = str(f.job_description);
  const location = str(f.work_location);
  if (!jobId) reasons.push("job_id is missing");
  if (!title) reasons.push("business_title is missing");
  if (!agency) reasons.push("agency is missing");
  if (!description) reasons.push("job_description is missing");

  const statedBorough = location ? boroughFromLocation(location) : null;
  const override =
    !statedBorough &&
    options.boroughOverride &&
    (BOROUGHS as readonly string[]).includes(options.boroughOverride)
      ? (options.boroughOverride as SeedRecord["borough"])
      : null;
  const borough = statedBorough ?? override;
  const boroughReason = `borough cannot be determined from work_location (${location ?? "missing"})`;
  if (!borough) reasons.push(boroughReason);

  const pay = compensation(f.pay);
  if (!pay) reasons.push("no pay range, so a paid role cannot be confirmed");

  const level = str(f.career_level);
  if (level !== "Student" && level !== "Entry-Level")
    reasons.push("career_level is not Student or Entry-Level");

  const today = options.today ?? new Date().toISOString().slice(0, 10);
  const until = str(f.post_until);
  const hasDeadline = !!until && /^\d{4}-\d{2}-\d{2}$/.test(until);
  if (hasDeadline && until < today)
    reasons.push(`the posting deadline (${until}) has passed`);

  if (reasons.length > 0 || !jobId || !title || !agency || !description)
    return {
      ok: false,
      reasons,
      needsBorough: reasons.length === 1 && reasons[0] === boroughReason,
    };

  const verifiedAt = new Date(options.verifiedAt).toISOString();
  const url = jobsNycSourceUrl(jobId);
  const hours = str(f.hours_shift);
  const typeCode = str(f.employment_type);
  const schedule =
    hours ??
    (typeCode === "F" ? "Full-time" : typeCode === "P" ? "Part-time" : null);

  const extracted = extractedLines(candidate.extracted);
  const apply = str(f.to_apply);
  const residencyText = str(f.residency_text);
  const residency = residencyText ? residencyFromSource(residencyText) : null;
  const notes = [
    ...(residencyText
      ? [
          residency
            ? `NYC residency required: ${residency === "yes" ? "Yes" : "No"} (official: "${residencyText}")`
            : `Residency (official): "${residencyText}"`,
        ]
      : []),
    ...extracted.lines,
    ...(apply ? [`How to apply (as posted): ${apply}`] : []),
  ];

  const entry: SeedRecord = {
    program_name: title,
    organization_name: agency,
    description: summarize(description),
    category: "Career-Readiness Programs",
    stage_eligibility:
      level === "Student"
        ? ["College Student"]
        : ["Recent Graduate / Early Career"],
    cost_classification: "Paid",
    borough: borough as SeedRecord["borough"],
    neighborhood: null,
    tags: null,
    latitude: null,
    longitude: null,
    eligibility_notes: notes.length ? notes.join("\n") : null,
    application_status: hasDeadline ? "Open" : "Not confirmed",
    deadline_type: hasDeadline ? "Fixed date" : "Not confirmed",
    application_deadline: hasDeadline ? until : null,
    direct_next_step_url: null,
    schedule_summary: schedule ?? "Not confirmed",
    delivery_format: "Not confirmed",
    compensation_summary: (pay as NonNullable<typeof pay>).text,
    website_url: `https://data.cityofnewyork.us/d/${JOBS_NYC_ID}`,
    source_org_name: SOURCE_ORG,
    source_url: url,
    last_verified_at: verifiedAt,
  };

  const row = (locator: string, excerpt: string): FieldEvidence => ({
    locator,
    excerpt,
  });
  const basis = `posting_type External; career_level ${level}`;
  const evidence: Record<string, FieldEvidence> = {
    program_name: row("business_title", title),
    organization_name: row("agency", agency),
    description: row("job_description", description.slice(0, 300)),
    category: row("rule:category", `${basis}. ${MAPPING_RULES.category}`),
    stage_eligibility: row(
      "rule:career_level",
      `career_level ${level}. ${
        level === "Student"
          ? MAPPING_RULES.stageStudent
          : MAPPING_RULES.stageEntry
      }`,
    ),
    cost_classification: row(
      "rule:cost",
      `${(pay as NonNullable<typeof pay>).excerpt}. ${MAPPING_RULES.cost}`,
    ),
    borough: statedBorough
      ? row("work_location", location as string)
      : row(
          "curator",
          `Borough ${String(override)} chosen by the reviewing curator; work_location "${location ?? ""}" names no single borough.`,
        ),
    compensation_summary: row(
      "salary_range_from, salary_range_to, salary_frequency",
      (pay as NonNullable<typeof pay>).excerpt,
    ),
    website_url: row(`dataset:${JOBS_NYC_ID}`, entry.website_url),
    source_org_name: row(`dataset:${JOBS_NYC_ID}`, SOURCE_ORG),
    source_url: row("job_id", url),
    last_verified_at: row("snapshot.capturedAt", verifiedAt),
  };
  if (hasDeadline) {
    const deadline = row("post_until", String(until));
    evidence.application_status = row("post_until", `open until ${until}`);
    evidence.deadline_type = deadline;
    evidence.application_deadline = deadline;
  }
  if (schedule)
    evidence.schedule_summary = hours
      ? row("hours_shift", hours)
      : row(
          "rule:full_time_part_time_indicator",
          `full_time_part_time_indicator ${String(typeCode)}. ${MAPPING_RULES.schedule}`,
        );
  if (notes.length)
    evidence.eligibility_notes = row(
      "rule:residency_requirement; extracted evidence quotes; to_apply",
      [
        ...(residencyText
          ? [
              residency
                ? `${residencyText} (${MAPPING_RULES.residency})`
                : residencyText,
            ]
          : []),
        ...extracted.quotes,
        ...(apply ? [apply] : []),
      ].join(" | "),
    );

  return {
    ok: true,
    input: {
      schemaVersion: 1,
      opportunityType: "paid_work",
      entry,
    },
    evidence,
  };
}

/** Public event type for a schema-v2 candidate's source-field diff. */
export function eventTypeForSourceDiff(
  classification: string,
  changes: Record<string, unknown>,
): "newly_verified" | "deadline_changed" | null {
  if (classification === "new") return "newly_verified";
  if (classification !== "updated") return null;
  return "post_until" in changes ? "deadline_changed" : "newly_verified";
}

/** The public entry URL a Jobs NYC candidate publishes to, or null. */
export function publishedSourceUrlFor(data: unknown): string | null {
  if (typeof data !== "object" || data === null) return null;
  const c = data as {
    schemaVersion?: unknown;
    sourceKind?: unknown;
    sourceKey?: unknown;
  };
  if (c.schemaVersion !== 2 || c.sourceKind !== "jobs-nyc") return null;
  if (typeof c.sourceKey !== "string" || !c.sourceKey.trim()) return null;
  // Same normalization the publish path applies to source_url.
  return new URL(jobsNycSourceUrl(c.sourceKey.trim())).toString();
}

const RESIDENCY_NOT_REQUIRED =
  /\bresidency\b[^.]*\bnot required\b|\bno residency requirements?\b/i;
const RESIDENCY_REQUIRED =
  /\b(new york city|nyc) residency (is )?(generally )?required\b/i;

/**
 * Summarizes the official residency_requirement text as "yes" or "no" only
 * when its wording is unambiguous; otherwise returns null and the text is
 * shown as written. New York State residency, or residency in "the City or
 * nearby counties", is not NYC residency and is left unsummarized.
 */
export function residencyFromSource(text: string): "yes" | "no" | null {
  const no = RESIDENCY_NOT_REQUIRED.test(text);
  const yes = RESIDENCY_REQUIRED.test(text);
  if (no === yes) return null;
  return yes ? "yes" : "no";
}
