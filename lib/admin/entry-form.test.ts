import { describe, expect, it } from "vitest";

import {
  buildCandidateRecord,
  emptyEntryFormValues,
  entryRecordToNewEntry,
  entryToFormValues,
  mapErrorsToFields,
  validateEntryForm,
  type EntryFormValues,
} from "./entry-form";
import { validateSeedRecord } from "@/lib/seed/validate";
import type { Entry } from "@/lib/db/schema";

/**
 * Unit tests for the SHARED Admin Entry form helpers (Task 17.1).
 *
 * These lock in that the form's client/server validation runs through the SAME
 * `validateSeedRecord` (Property 5 / Requirement 6.6) and that field-level
 * errors are preserved per control (Requirement 6.7), including the tags edge
 * cases (Requirement 6.8).
 */

/** A fully valid set of form values, used as a baseline to mutate per case. */
function validValues(): EntryFormValues {
  return {
    programName: "Summer Coding Lab",
    organizationName: "Tech Forward NYC",
    description: "A free summer coding program for high schoolers.",
    category: "Learning Programs",
    stageEligibility: ["High School"],
    costClassification: "Free",
    borough: "Brooklyn",
    neighborhood: "Bushwick",
    latitude: "40.6958",
    longitude: "-73.9171",
    eligibilityNotes: "Open to NYC residents aged 14-18.",
    applicationStatus: "Open",
    deadlineType: "Fixed date",
    applicationDeadline: "2026-04-15",
    directNextStepUrl: "https://example.org/coding-lab/apply",
    scheduleSummary: "Monday through Thursday, 9 AM to 3 PM",
    deliveryFormat: "In person",
    compensationSummary: "Not applicable",
    tags: ["coding", "summer"],
    websiteUrl: "https://example.org/coding-lab",
    sourceOrgName: "Tech Forward NYC",
    sourceUrl: "https://example.org/about",
    lastVerifiedAt: "2026-01-15",
  };
}

describe("validateEntryForm — valid record", () => {
  it("accepts a fully valid record and returns the narrowed SeedRecord", () => {
    const result = validateEntryForm(validValues());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.program_name).toBe("Summer Coding Lab");
      expect(result.record.stage_eligibility).toEqual(["High School"]);
      expect(result.record.tags).toEqual(["coding", "summer"]);
    }
  });
});

describe("validateEntryForm — missing required fields", () => {
  const requiredFields: (keyof EntryFormValues)[] = [
    "programName",
    "organizationName",
    "description",
    "category",
    "costClassification",
    "borough",
    "applicationStatus",
    "deadlineType",
    "scheduleSummary",
    "deliveryFormat",
    "compensationSummary",
    "websiteUrl",
    "sourceOrgName",
    "sourceUrl",
    "lastVerifiedAt",
  ];

  for (const field of requiredFields) {
    it(`rejects when ${field} is blank and keys the error to that field`, () => {
      const values = { ...validValues(), [field]: "" };
      const result = validateEntryForm(values);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(
          result.errors[field as keyof typeof result.errors],
        ).toBeDefined();
      }
    });
  }

  it("rejects when all required fields are blank (empty form)", () => {
    const result = validateEntryForm(emptyEntryFormValues());
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.programName).toBeDefined();
      expect(result.errors.stageEligibility).toBeDefined();
      expect(result.errors.websiteUrl).toBeDefined();
    }
  });
});

describe("validateEntryForm — invalid URL", () => {
  it("rejects a syntactically invalid website_url", () => {
    const result = validateEntryForm({
      ...validValues(),
      websiteUrl: "not a url",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.websiteUrl).toBeDefined();
    }
  });

  it("rejects a syntactically invalid source_url", () => {
    const result = validateEntryForm({
      ...validValues(),
      sourceUrl: "http://",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.sourceUrl).toBeDefined();
    }
  });
});

describe("validateEntryForm — stage_eligibility", () => {
  it("rejects an empty stage_eligibility array", () => {
    const result = validateEntryForm({
      ...validValues(),
      stageEligibility: [],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.stageEligibility).toBeDefined();
    }
  });

  it("rejects an invalid stage value", () => {
    const result = validateEntryForm({
      ...validValues(),
      stageEligibility: ["Toddler"],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.stageEligibility).toBeDefined();
    }
  });

  it("accepts multiple valid stages", () => {
    const result = validateEntryForm({
      ...validValues(),
      stageEligibility: ["High School", "College Student"],
    });
    expect(result.ok).toBe(true);
  });
});

describe("validateEntryForm — tags (Requirement 6.8)", () => {
  it("accepts no tags (empty array → treated as null/no tags)", () => {
    const result = validateEntryForm({ ...validValues(), tags: [] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      // normalizeTags collapses an empty array to null (no tags).
      expect(result.record.tags).toBeNull();
    }
  });

  it("accepts valid string tags and preserves order", () => {
    const result = validateEntryForm({
      ...validValues(),
      tags: ["stem", "free", "brooklyn"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.tags).toEqual(["stem", "free", "brooklyn"]);
    }
  });

  it("drops blank/whitespace-only tag entries", () => {
    const result = validateEntryForm({
      ...validValues(),
      tags: ["  ", "real", ""],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.tags).toEqual(["real"]);
    }
  });

  it("preserves nonblank free-text tags byte-for-byte", () => {
    const result = validateEntryForm({
      ...validValues(),
      tags: ["  youth coding  ", "Café 🎓"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.tags).toEqual(["  youth coding  ", "Café 🎓"]);
    }
  });

  it("rejects a present-but-non-string tag at the candidate level", () => {
    // The form itself only produces string[]; this guards the shared validator
    // against a non-string element reaching the SeedRecord candidate.
    const candidate = {
      ...(buildCandidateRecord(validValues()) as Record<string, unknown>),
      tags: ["ok", 123],
    };
    const result = validateSeedRecord(candidate);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some((e) => e.startsWith("tags:"))).toBe(true);
    }
  });
});

describe("validateEntryForm — optional numeric fields", () => {
  it("rejects a non-numeric latitude", () => {
    const result = validateEntryForm({ ...validValues(), latitude: "abc" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.latitude).toBeDefined();
    }
  });

  it("treats blank latitude/longitude as absent (valid)", () => {
    const result = validateEntryForm({
      ...validValues(),
      latitude: "",
      longitude: "",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.latitude).toBeNull();
      expect(result.record.longitude).toBeNull();
    }
  });
});

describe("client/server validation parity (Property 5)", () => {
  it("validateEntryForm agrees with validateSeedRecord on the same candidate", () => {
    const cases: EntryFormValues[] = [
      validValues(),
      { ...validValues(), websiteUrl: "bad" },
      { ...validValues(), stageEligibility: [] },
      { ...validValues(), programName: "" },
      emptyEntryFormValues(),
    ];
    for (const values of cases) {
      const candidate = buildCandidateRecord(values);
      const direct = validateSeedRecord(candidate);
      const viaForm = validateEntryForm(values);
      expect(viaForm.ok).toBe(direct.valid);
    }
  });
});

describe("text fidelity", () => {
  it("preserves nonblank text byte-for-byte while validating it", () => {
    const result = validateEntryForm({
      ...validValues(),
      programName: "  Summer Coding Lab  ",
      description: "Line one.\nLine two.  ",
      neighborhood: "  Bushwick  ",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.program_name).toBe("  Summer Coding Lab  ");
      expect(result.record.description).toBe("Line one.\nLine two.  ");
      expect(result.record.neighborhood).toBe("  Bushwick  ");
    }
  });

  it("still rejects required text containing only whitespace", () => {
    const result = validateEntryForm({
      ...validValues(),
      programName: "   ",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.programName).toBeDefined();
    }
  });
});

describe("mapErrorsToFields", () => {
  it("keys each prefixed validator message to the camelCase form field", () => {
    const mapped = mapErrorsToFields([
      "website_url: must be a syntactically valid URL",
      "stage_eligibility: must be a non-empty array",
      "program_name: is required and must be a non-empty string",
    ]);
    expect(mapped.websiteUrl).toBe("must be a syntactically valid URL");
    expect(mapped.stageEligibility).toBe("must be a non-empty array");
    expect(mapped.programName).toBe(
      "is required and must be a non-empty string",
    );
  });

  it("keeps the first message per field", () => {
    const mapped = mapErrorsToFields([
      "category: must be one of X",
      "category: another problem",
    ]);
    expect(mapped.category).toBe("must be one of X");
  });
});

describe("entryToFormValues (edit prefill)", () => {
  it("prefills from an Entry and renders nullable columns as empty", () => {
    const entry: Entry = {
      id: "00000000-0000-4000-8000-000000000000",
      programName: "P",
      organizationName: "O",
      description: "D",
      category: "Learning Programs",
      stageEligibility: ["College Student"],
      costClassification: "Low-Cost",
      borough: "Queens",
      neighborhood: null,
      tags: null,
      latitude: null,
      longitude: null,
      eligibilityNotes: null,
      applicationStatus: "Open",
      deadlineType: "Rolling",
      applicationDeadline: null,
      directNextStepUrl: "https://example.org/apply",
      scheduleSummary: "Weekday evenings",
      deliveryFormat: "Hybrid",
      compensationSummary: "$20 per hour",
      websiteUrl: "https://example.org",
      sourceOrgName: "O",
      sourceUrl: "https://example.org/src",
      lastVerifiedAt: new Date("2026-02-01T00:00:00Z"),
      hidden: false,
      retired: false,
      healthCheckStatus: null,
      healthCheckCode: null,
      healthLastOkAt: null,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
    };
    const values = entryToFormValues(entry);
    expect(values.programName).toBe("P");
    expect(values.stageEligibility).toEqual(["College Student"]);
    expect(values.neighborhood).toBe("");
    expect(values.tags).toEqual([]);
    expect(values.latitude).toBe("");
    expect(values.lastVerifiedAt).toBe("2026-02-01");
  });
});

describe("entryRecordToNewEntry", () => {
  it("maps a validated record into Drizzle columns via the shared seed mapper", () => {
    const result = validateEntryForm(validValues());
    expect(result.ok).toBe(true);
    if (result.ok) {
      const newEntry = entryRecordToNewEntry(result.record);
      expect(newEntry.programName).toBe("Summer Coding Lab");
      expect(newEntry.stageEligibility).toEqual(["High School"]);
      expect(newEntry.tags).toEqual(["coding", "summer"]);
      expect(newEntry.lastVerifiedAt).toBeInstanceOf(Date);
    }
  });
});
