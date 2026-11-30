import { describe, expect, it } from "vitest";
import { validateSeedRecord } from "./validate";
import type { SeedRecord } from "./types";

/**
 * A minimal, fully valid seed record used as a base for the tests. Individual
 * tests clone and mutate this to isolate a single failing condition.
 */
function baseValidRecord(): SeedRecord {
  return {
    program_name: "Summer Coding Academy",
    organization_name: "Tech Forward NYC",
    description: "A free summer program teaching web development.",
    category: "Learning Programs",
    stage_eligibility: ["High School"],
    cost_classification: "Free",
    borough: "Brooklyn",
    application_status: "Open",
    deadline_type: "Rolling",
    schedule_summary: "Weekday evenings",
    delivery_format: "Hybrid",
    compensation_summary: "Not applicable",
    website_url: "https://techforward.example.org",
    source_org_name: "Tech Forward NYC",
    source_url: "https://techforward.example.org/about",
    last_verified_at: "2024-01-15",
  };
}

/** Helper that asserts a result is invalid and returns its error list. */
function expectInvalid(record: unknown): string[] {
  const result = validateSeedRecord(record);
  expect(result.valid).toBe(false);
  if (result.valid) {
    throw new Error("expected invalid result");
  }
  expect(result.errors.length).toBeGreaterThan(0);
  return result.errors;
}

describe("validateSeedRecord", () => {
  it("accepts a fully valid record", () => {
    const result = validateSeedRecord(baseValidRecord());
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data.program_name).toBe("Summer Coding Academy");
    }
  });

  it("rejects non-object inputs with a single error", () => {
    for (const bad of [null, undefined, 42, "x", true, []]) {
      const result = validateSeedRecord(bad);
      expect(result.valid).toBe(false);
    }
  });

  describe("required fields", () => {
    const requiredFields = [
      "program_name",
      "organization_name",
      "description",
      "category",
      "cost_classification",
      "borough",
      "application_status",
      "deadline_type",
      "schedule_summary",
      "delivery_format",
      "compensation_summary",
      "source_org_name",
      "website_url",
      "source_url",
      "last_verified_at",
    ] as const;

    for (const field of requiredFields) {
      it(`rejects a record missing "${field}" and names it`, () => {
        const record: Record<string, unknown> = { ...baseValidRecord() };
        delete record[field];
        const errors = expectInvalid(record);
        expect(errors.some((e) => e.startsWith(field))).toBe(true);
      });

      it(`rejects a record with an empty "${field}" and names it`, () => {
        const record: Record<string, unknown> = { ...baseValidRecord() };
        record[field] = "";
        const errors = expectInvalid(record);
        expect(errors.some((e) => e.startsWith(field))).toBe(true);
      });
    }
  });

  describe("URL validation", () => {
    it("rejects an invalid website_url", () => {
      const record = { ...baseValidRecord(), website_url: "not a url" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("website_url"))).toBe(true);
    });

    it("rejects an invalid source_url", () => {
      const record = { ...baseValidRecord(), source_url: "http://" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("source_url"))).toBe(true);
    });

    it("accepts a valid URL that includes a path", () => {
      const record = {
        ...baseValidRecord(),
        website_url: "https://x.org/programs/a",
        source_url: "https://x.org/source/doc?ref=1#frag",
      };
      expect(validateSeedRecord(record).valid).toBe(true);
    });

    it("accepts an https direct next-step URL and rejects non-http protocols", () => {
      expect(
        validateSeedRecord({
          ...baseValidRecord(),
          direct_next_step_url: "https://example.org/apply",
        }).valid,
      ).toBe(true);

      const errors = expectInvalid({
        ...baseValidRecord(),
        direct_next_step_url: "ftp://example.org/apply",
      });
      expect(errors.some((e) => e.startsWith("direct_next_step_url"))).toBe(
        true,
      );
    });
  });

  describe("actionable listing fields", () => {
    it("accepts explicit not-confirmed states", () => {
      const result = validateSeedRecord({
        ...baseValidRecord(),
        application_status: "Not confirmed",
        deadline_type: "Not confirmed",
        application_deadline: null,
        direct_next_step_url: null,
        schedule_summary: "Not confirmed",
        delivery_format: "Not confirmed",
        compensation_summary: "Not confirmed",
      });
      expect(result.valid).toBe(true);
    });

    it("requires a date for a fixed deadline", () => {
      const errors = expectInvalid({
        ...baseValidRecord(),
        deadline_type: "Fixed date",
        application_deadline: null,
      });
      expect(errors.some((e) => e.startsWith("application_deadline"))).toBe(
        true,
      );
    });

    it("accepts a fixed deadline with a valid ISO date", () => {
      expect(
        validateSeedRecord({
          ...baseValidRecord(),
          deadline_type: "Fixed date",
          application_deadline: "2026-05-01",
        }).valid,
      ).toBe(true);
    });

    it("rejects a date for rolling or not-confirmed deadlines", () => {
      const errors = expectInvalid({
        ...baseValidRecord(),
        deadline_type: "Rolling",
        application_deadline: "2026-05-01",
      });
      expect(errors.some((e) => e.startsWith("application_deadline"))).toBe(
        true,
      );
    });

    it("rejects unknown status and format values", () => {
      const errors = expectInvalid({
        ...baseValidRecord(),
        application_status: "Maybe",
        delivery_format: "Teleportation",
      });
      expect(errors.some((e) => e.startsWith("application_status"))).toBe(true);
      expect(errors.some((e) => e.startsWith("delivery_format"))).toBe(true);
    });
  });

  describe("stage_eligibility", () => {
    it("rejects a missing stage_eligibility", () => {
      const record: Record<string, unknown> = { ...baseValidRecord() };
      delete record.stage_eligibility;
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("stage_eligibility"))).toBe(true);
    });

    it("rejects a non-array stage_eligibility", () => {
      const record = { ...baseValidRecord(), stage_eligibility: "High School" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("stage_eligibility"))).toBe(true);
    });

    it("rejects an empty stage_eligibility array", () => {
      const record = { ...baseValidRecord(), stage_eligibility: [] };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("stage_eligibility"))).toBe(true);
    });

    it("rejects an invalid Stage value", () => {
      const record = {
        ...baseValidRecord(),
        stage_eligibility: ["High School", "Toddler"],
      };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("stage_eligibility"))).toBe(true);
    });

    it("accepts a single valid stage", () => {
      const record = {
        ...baseValidRecord(),
        stage_eligibility: ["College Student"],
      };
      expect(validateSeedRecord(record).valid).toBe(true);
    });

    it("accepts multiple valid stages", () => {
      const record = {
        ...baseValidRecord(),
        stage_eligibility: [
          "High School",
          "College Student",
          "Recent Graduate / Early Career",
        ],
      };
      expect(validateSeedRecord(record).valid).toBe(true);
    });
  });

  describe("enum fields", () => {
    it("rejects an out-of-union category", () => {
      const record = { ...baseValidRecord(), category: "Food Programs" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("category"))).toBe(true);
    });

    it("rejects an out-of-union cost_classification", () => {
      const record = { ...baseValidRecord(), cost_classification: "Cheap" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("cost_classification"))).toBe(
        true,
      );
    });

    it("rejects an out-of-union borough", () => {
      const record = { ...baseValidRecord(), borough: "Long Island" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("borough"))).toBe(true);
    });
  });

  describe("last_verified_at", () => {
    it("accepts a valid ISO date", () => {
      const record = { ...baseValidRecord(), last_verified_at: "2023-11-30" };
      expect(validateSeedRecord(record).valid).toBe(true);
    });

    it("accepts a valid ISO date-time", () => {
      const record = {
        ...baseValidRecord(),
        last_verified_at: "2023-11-30T08:15:00Z",
      };
      expect(validateSeedRecord(record).valid).toBe(true);
    });

    it("rejects a garbage date string", () => {
      const record = {
        ...baseValidRecord(),
        last_verified_at: "last tuesday",
      };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("last_verified_at"))).toBe(true);
    });

    it("rejects an impossible date", () => {
      const record = { ...baseValidRecord(), last_verified_at: "2024-13-40" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("last_verified_at"))).toBe(true);
    });
  });

  describe("tags", () => {
    it("accepts a record with tags absent", () => {
      const record: Record<string, unknown> = { ...baseValidRecord() };
      delete record.tags;
      expect(validateSeedRecord(record).valid).toBe(true);
    });

    it("accepts an empty tags array", () => {
      const record = { ...baseValidRecord(), tags: [] };
      expect(validateSeedRecord(record).valid).toBe(true);
    });

    it("accepts valid string tags", () => {
      const record = {
        ...baseValidRecord(),
        tags: ["stem", "free", "summer"],
      };
      expect(validateSeedRecord(record).valid).toBe(true);
    });

    it("rejects tags containing a non-string element", () => {
      const record = { ...baseValidRecord(), tags: ["stem", 42] };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("tags"))).toBe(true);
    });

    it("rejects a non-array tags value", () => {
      const record = { ...baseValidRecord(), tags: "stem" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("tags"))).toBe(true);
    });
  });

  describe("optional scalar fields", () => {
    it("accepts valid optional fields", () => {
      const record = {
        ...baseValidRecord(),
        neighborhood: "Bushwick",
        eligibility_notes: "Open to NYC residents aged 14-18.",
        latitude: 40.6958,
        longitude: -73.9171,
      };
      expect(validateSeedRecord(record).valid).toBe(true);
    });

    it("rejects a non-number latitude", () => {
      const record = { ...baseValidRecord(), latitude: "40.7" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("latitude"))).toBe(true);
    });

    it("rejects a non-number longitude", () => {
      const record = { ...baseValidRecord(), longitude: "-73.9" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("longitude"))).toBe(true);
    });

    it("rejects a non-string neighborhood", () => {
      const record = { ...baseValidRecord(), neighborhood: 123 };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("neighborhood"))).toBe(true);
    });
  });

  describe("null optional fields (treated as absent)", () => {
    it("accepts neighborhood/latitude/longitude explicitly null", () => {
      const record = {
        ...baseValidRecord(),
        neighborhood: null,
        latitude: null,
        longitude: null,
      };
      expect(validateSeedRecord(record).valid).toBe(true);
    });

    it("accepts eligibility_notes explicitly null", () => {
      const record = { ...baseValidRecord(), eligibility_notes: null };
      expect(validateSeedRecord(record).valid).toBe(true);
    });

    it("accepts tags explicitly null", () => {
      const record = { ...baseValidRecord(), tags: null };
      expect(validateSeedRecord(record).valid).toBe(true);
    });

    it("still rejects tags present as a string", () => {
      const record = { ...baseValidRecord(), tags: "stem" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("tags"))).toBe(true);
    });

    it("still rejects tags with a non-string element", () => {
      const record = { ...baseValidRecord(), tags: ["stem", 42] };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("tags"))).toBe(true);
    });

    it("still rejects a non-number latitude present", () => {
      const record = { ...baseValidRecord(), latitude: "40.7" };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("latitude"))).toBe(true);
    });

    it("still rejects a non-string neighborhood present", () => {
      const record = { ...baseValidRecord(), neighborhood: 123 };
      const errors = expectInvalid(record);
      expect(errors.some((e) => e.startsWith("neighborhood"))).toBe(true);
    });
  });

  it("accumulates multiple errors at once", () => {
    const record = {
      // program_name missing
      organization_name: "",
      description: "ok",
      category: "Bad Category",
      stage_eligibility: [],
      cost_classification: "Nope",
      borough: "Nowhere",
      website_url: "bad url",
      source_org_name: "Src",
      source_url: "also bad",
      last_verified_at: "nope",
    };
    const errors = expectInvalid(record);
    expect(errors.length).toBeGreaterThan(5);
  });
});
