import { describe, expect, it } from "vitest";

import { validateCandidate } from "./contracts";
import {
  MAPPING_RULES,
  boroughFromLocation,
  eventTypeForSourceDiff,
  jobsNycSourceUrl,
  mapSourceCandidate,
  publishedSourceUrlFor,
  residencyFromSource,
} from "./map-to-entry";

const OPTIONS = { verifiedAt: "2026-12-04T12:00:00.000Z", today: "2026-12-04" };

function job(fields: Record<string, unknown> = {}, extra: object = {}) {
  return {
    schemaVersion: 2,
    sourceKind: "jobs-nyc",
    sourceKey: "123",
    fields: {
      job_id: "123",
      agency: "DEPT OF EXAMPLE",
      business_title: "Program Aide",
      career_level: "Entry-Level",
      pay: { from: 42723, to: 69243, frequency: "Annual" },
      employment_type: "F",
      work_location: "Manhattan Floating Staff",
      post_until: "2026-12-28",
      to_apply: 'Click the "Apply Now" button.',
      hours_shift: null,
      job_description: "Assist the program team.",
      ...fields,
    },
    ...extra,
  };
}

describe("boroughFromLocation", () => {
  it.each([
    ["Brooklyn Floating Staff", "Brooklyn"],
    ["30-30 Thomson Ave L I City Qns", "Queens"],
    ["1 Centre St, Manhattan", "Manhattan"],
    ["Staten Island Ferry Terminal", "Staten Island"],
    ["Bronx Borough Office", "Bronx"],
    ["26 Central Avenue, S.I.,", "Staten Island"],
  ])("%s -> %s", (text, expected) =>
    expect(boroughFromLocation(text)).toBe(expected),
  );

  it("refuses ambiguous or unknown locations", () => {
    expect(boroughFromLocation("Queens-SI Floating Staff")).toBeNull();
    expect(boroughFromLocation("Citywide")).toBeNull();
    expect(boroughFromLocation("Albany")).toBeNull();
    // "si" inside a longer word must not count as Staten Island.
    expect(boroughFromLocation("Business Center")).toBeNull();
    expect(boroughFromLocation("255 Greenwich Street")).toBeNull();
  });
});

describe("mapSourceCandidate (jobs-nyc)", () => {
  it("maps a complete posting and passes the existing candidate validation", () => {
    const mapped = mapSourceCandidate(job(), OPTIONS);
    expect(mapped.ok).toBe(true);
    if (!mapped.ok) return;
    expect(mapped.input.entry).toMatchObject({
      program_name: "Program Aide",
      organization_name: "DEPT OF EXAMPLE",
      borough: "Manhattan",
      cost_classification: "Paid",
      application_status: "Open",
      deadline_type: "Fixed date",
      application_deadline: "2026-12-28",
      schedule_summary: "Full-time",
      compensation_summary: "$42,723–$69,243 per year",
      delivery_format: "Not confirmed",
      direct_next_step_url: null,
      source_url: jobsNycSourceUrl("123"),
      last_verified_at: OPTIONS.verifiedAt,
    });
    const validated = validateCandidate(mapped.input, mapped.evidence);
    expect(validated.valid).toBe(true);
  });

  it("uses an unconfirmed deadline instead of inventing one", () => {
    const mapped = mapSourceCandidate(
      job({ post_until: "Not confirmed" }),
      OPTIONS,
    );
    expect(mapped.ok && mapped.input.entry).toMatchObject({
      application_status: "Not confirmed",
      deadline_type: "Not confirmed",
      application_deadline: null,
    });
    expect(
      mapped.ok && validateCandidate(mapped.input, mapped.evidence).valid,
    ).toBe(true);
  });

  it.each([
    ["ambiguous borough", { work_location: "Queens-SI Floating Staff" }],
    ["no pay", { pay: { from: null, to: null, frequency: null } }],
    ["expired posting", { post_until: "2026-12-01" }],
    ["missing title", { business_title: null }],
    ["wrong career level", { career_level: "Experienced" }],
  ])("rejects %s with a reason", (_label, override) => {
    const mapped = mapSourceCandidate(job(override), OPTIONS);
    expect(mapped.ok).toBe(false);
    expect(!mapped.ok && mapped.reasons.length).toBeGreaterThan(0);
  });

  it("adds only evidence-backed extracted facts to eligibility notes", () => {
    const extracted = {
      fields: {
        minimum_age: {
          value: 18,
          evidence_quote: "at least 18 years old",
          source_field: "x",
        },
        education_requirement: "Not confirmed",
      },
    };
    const mapped = mapSourceCandidate(job({}, { extracted }), OPTIONS);
    expect(mapped.ok).toBe(true);
    if (!mapped.ok) return;
    const notes = mapped.input.entry.eligibility_notes ?? "";
    expect(notes).toContain("Minimum age: 18");
    expect(notes).not.toContain("Education");
    expect(mapped.evidence.eligibility_notes?.excerpt).toContain(
      "at least 18 years old",
    );
  });

  it("cites classification rules as rules, not as source quotes", () => {
    const mapped = mapSourceCandidate(
      job({ career_level: "Student" }),
      OPTIONS,
    );
    if (!mapped.ok) throw new Error("expected mapping");
    expect(mapped.evidence.stage_eligibility?.locator).toBe(
      "rule:career_level",
    );
    expect(mapped.evidence.stage_eligibility?.excerpt).toContain(
      MAPPING_RULES.stageStudent,
    );
    expect(mapped.evidence.category?.locator).toBe("rule:category");
    expect(mapped.evidence.schedule_summary?.locator).toBe(
      "rule:full_time_part_time_indicator",
    );
    // Source wording keeps its source-field locator.
    expect(mapped.evidence.program_name?.locator).toBe("business_title");
  });

  it("shows extracted eligibility as the verbatim quote, not model wording", () => {
    const extracted = {
      fields: {
        education_requirement: {
          value: "College enrollment (model paraphrase)",
          evidence_quote: "enrolled at an accredited college",
          source_field: "x",
        },
      },
    };
    const mapped = mapSourceCandidate(job({}, { extracted }), OPTIONS);
    const notes = mapped.ok ? (mapped.input.entry.eligibility_notes ?? "") : "";
    expect(notes).toContain('"enrolled at an accredited college"');
    expect(notes).not.toContain("model paraphrase");
  });

  it("works with no extraction at all", () => {
    const mapped = mapSourceCandidate(job(), OPTIONS);
    expect(mapped.ok && mapped.input.entry.eligibility_notes).toContain(
      "How to apply (as posted)",
    );
  });

  it("truncates long descriptions without cutting a word", () => {
    const long = `${"word ".repeat(400)}end`;
    const mapped = mapSourceCandidate(job({ job_description: long }), OPTIONS);
    const description = mapped.ok ? mapped.input.entry.description : "";
    expect(description.length).toBeLessThanOrEqual(501);
    expect(description.endsWith("…")).toBe(true);
  });
});

describe("other candidates", () => {
  it("does not map SBS training listings, and says why", () => {
    const mapped = mapSourceCandidate(
      {
        schemaVersion: 2,
        sourceKind: "sbs-courses",
        sourceKey: "k",
        fields: {},
      },
      OPTIONS,
    );
    expect(mapped.ok).toBe(false);
    expect(!mapped.ok && mapped.reasons[0]).toContain("mostly paid");
  });

  it("rejects non-candidates", () => {
    expect(mapSourceCandidate(null, OPTIONS).ok).toBe(false);
    expect(mapSourceCandidate({ schemaVersion: 1 }, OPTIONS).ok).toBe(false);
    expect(
      mapSourceCandidate({ schemaVersion: 2, fields: { title: "x" } }, OPTIONS)
        .ok,
    ).toBe(false);
  });
});

describe("eventTypeForSourceDiff", () => {
  it("classifies new, deadline change, other updates, and non-events", () => {
    expect(eventTypeForSourceDiff("new", {})).toBe("newly_verified");
    expect(eventTypeForSourceDiff("updated", { post_until: {} })).toBe(
      "deadline_changed",
    );
    expect(eventTypeForSourceDiff("updated", { agency: {} })).toBe(
      "newly_verified",
    );
    expect(eventTypeForSourceDiff("closed", {})).toBeNull();
  });
});

describe("curator borough override", () => {
  const ambiguous = job({ work_location: "255 Greenwich Street" });

  it("flags a candidate whose only problem is the borough", () => {
    const mapped = mapSourceCandidate(ambiguous, OPTIONS);
    expect(mapped).toMatchObject({ ok: false, needsBorough: true });
  });

  it("does not offer a borough fix when other problems remain", () => {
    const mapped = mapSourceCandidate(
      job({ work_location: "255 Greenwich Street", business_title: null }),
      OPTIONS,
    );
    expect(mapped).toMatchObject({ ok: false, needsBorough: false });
  });

  it("publishes with the curator's borough and cites the curator", () => {
    const mapped = mapSourceCandidate(ambiguous, {
      ...OPTIONS,
      boroughOverride: "Manhattan",
    });
    if (!mapped.ok) throw new Error("expected mapping");
    expect(mapped.input.entry.borough).toBe("Manhattan");
    expect(mapped.evidence.borough?.locator).toBe("curator");
    expect(mapped.evidence.borough?.excerpt).toContain("255 Greenwich Street");
    expect(validateCandidate(mapped.input, mapped.evidence).valid).toBe(true);
  });

  it("never lets a curator override a borough the source states", () => {
    const mapped = mapSourceCandidate(job(), {
      ...OPTIONS,
      boroughOverride: "Bronx",
    });
    expect(mapped.ok && mapped.input.entry.borough).toBe("Manhattan");
    expect(mapped.ok && mapped.evidence.borough?.locator).toBe("work_location");
  });

  it("ignores a value that is not a borough", () => {
    const mapped = mapSourceCandidate(ambiguous, {
      ...OPTIONS,
      boroughOverride: "Hoboken",
    });
    expect(mapped).toMatchObject({ ok: false, needsBorough: true });
  });
});

describe("publishedSourceUrlFor", () => {
  it("returns the normalized entry URL for a Jobs NYC candidate", () => {
    expect(
      publishedSourceUrlFor({
        schemaVersion: 2,
        sourceKind: "jobs-nyc",
        sourceKey: "123",
      }),
    ).toBe(jobsNycSourceUrl("123"));
  });

  it("returns null for anything else", () => {
    expect(
      publishedSourceUrlFor({
        schemaVersion: 2,
        sourceKind: "sbs-courses",
        sourceKey: "k",
      }),
    ).toBeNull();
    expect(publishedSourceUrlFor(null)).toBeNull();
  });
});

describe("residency from the official field", () => {
  it.each([
    [
      "New York City residency is generally required within 90 days of appointment. However, City Employees in certain titles may also reside in Nassau.",
      "yes",
    ],
    [
      "Residency in New York City, Nassau, Orange, Rockland, Suffolk, Putnam or Westchester counties required for employees with over two years of city service. New York City residency required within 90 days of hire for all other candidates.",
      "yes",
    ],
    ["New York City Residency is not required for this position", "no"],
    ["\u2022\tCity Residency is not required for this position.", "no"],
    ["NYCHA has no residency requirements.", "no"],
    [
      "Required: New York State residency as of the first day of employment.",
      null,
    ],
    [
      "The New York State Public Officers Law requires that at the date of appointment, you must be a resident of the City of New York or of Nassau, Westchester, Suffolk, Orange, Rockland or Putnam counties.",
      null,
    ],
  ])("%s -> %s", (text, expected) => {
    expect(residencyFromSource(text)).toBe(expected);
  });

  it("shows the official text word for word with its summary and cites the rule", () => {
    const text = "New York City Residency is not required for this position";
    const mapped = mapSourceCandidate(job({ residency_text: text }), OPTIONS);
    if (!mapped.ok) throw new Error("expected mapping");
    expect(mapped.input.entry.eligibility_notes).toContain(
      `NYC residency required: No (official: "${text}")`,
    );
    expect(mapped.evidence.eligibility_notes?.locator).toContain(
      "rule:residency_requirement",
    );
    expect(mapped.evidence.eligibility_notes?.excerpt).toContain(text);
  });

  it("shows ambiguous official text without a yes/no summary", () => {
    const text =
      "Required: New York State residency as of the first day of employment.";
    const mapped = mapSourceCandidate(job({ residency_text: text }), OPTIONS);
    const notes = mapped.ok ? (mapped.input.entry.eligibility_notes ?? "") : "";
    expect(notes).toContain(`Residency (official): "${text}"`);
    expect(notes).not.toContain("NYC residency required");
  });

  it("ignores residency the model extracted; only the official field counts", () => {
    const extracted = {
      fields: {
        residency_required: {
          value: "yes",
          evidence_quote: "Assist the program team.",
          source_field: "x",
        },
      },
    };
    const mapped = mapSourceCandidate(job({}, { extracted }), OPTIONS);
    const notes = mapped.ok ? (mapped.input.entry.eligibility_notes ?? "") : "";
    expect(notes).not.toContain("residency");
  });
});
