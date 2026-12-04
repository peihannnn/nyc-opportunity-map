import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import type { SeedRecord } from "@/lib/seed/types";
import { buildPrimarySources, canonicalSourceUrl } from "./primary-sources";

/**
 * Unit tests for `buildPrimarySources`, the pure helper that feeds the Data
 * Sources page's primary-source table. Tests cover deduplication, counting,
 * most-recent-date selection, sorting, and a regression check against the real
 * dev seed. Static page copy is intentionally not tested.
 */

/** Minimal seed record with only the fields the helper reads. */
function record(overrides: Partial<SeedRecord>): SeedRecord {
  return {
    program_name: overrides.program_name ?? "Program",
    organization_name: overrides.organization_name ?? "Org",
    description: overrides.description ?? "Desc",
    category: overrides.category ?? "Learning Programs",
    stage_eligibility: overrides.stage_eligibility ?? ["High School"],
    cost_classification: overrides.cost_classification ?? "Free",
    borough: overrides.borough ?? "Brooklyn",
    application_status: overrides.application_status ?? "Not confirmed",
    deadline_type: overrides.deadline_type ?? "Not confirmed",
    schedule_summary: overrides.schedule_summary ?? "Not confirmed",
    delivery_format: overrides.delivery_format ?? "Not confirmed",
    compensation_summary: overrides.compensation_summary ?? "Not confirmed",
    website_url: overrides.website_url ?? "https://example.org",
    source_org_name: overrides.source_org_name ?? "Source Org",
    source_url: overrides.source_url ?? "https://example.org/source",
    last_verified_at: overrides.last_verified_at ?? "2026-01-01",
  };
}

describe("buildPrimarySources", () => {
  it("returns an empty list for no records", () => {
    expect(buildPrimarySources([])).toEqual([]);
  });

  it("maps a single record to one source with count 1", () => {
    const result = buildPrimarySources([
      record({
        source_org_name: "CUNY",
        source_url: "https://cuny.edu/a",
        last_verified_at: "2026-03-01",
      }),
    ]);
    expect(result).toEqual([
      {
        organization: "CUNY",
        url: "https://cuny.edu/a",
        lastVerified: "2026-03-01",
        entryCount: 1,
      },
    ]);
  });

  it("deduplicates entries citing the same org and URL, counting them", () => {
    const result = buildPrimarySources([
      record({ source_org_name: "CUNY", source_url: "https://cuny.edu/a" }),
      record({ source_org_name: "CUNY", source_url: "https://cuny.edu/a" }),
      record({ source_org_name: "CUNY", source_url: "https://cuny.edu/a" }),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].entryCount).toBe(3);
  });

  it("treats the same org with different URLs as distinct sources", () => {
    const result = buildPrimarySources([
      record({ source_org_name: "CUNY", source_url: "https://cuny.edu/a" }),
      record({ source_org_name: "CUNY", source_url: "https://cuny.edu/b" }),
    ]);
    expect(result).toHaveLength(2);
    expect(result.map((s) => s.url)).toEqual([
      "https://cuny.edu/a",
      "https://cuny.edu/b",
    ]);
  });

  it("keeps the most recent verification date across duplicates", () => {
    const result = buildPrimarySources([
      record({
        source_org_name: "CUNY",
        source_url: "https://cuny.edu/a",
        last_verified_at: "2026-01-01",
      }),
      record({
        source_org_name: "CUNY",
        source_url: "https://cuny.edu/a",
        last_verified_at: "2026-09-15",
      }),
      record({
        source_org_name: "CUNY",
        source_url: "https://cuny.edu/a",
        last_verified_at: "2026-05-05",
      }),
    ]);
    expect(result[0].lastVerified).toBe("2026-09-15");
  });

  it("sorts sources by organization name (case-insensitive), then URL", () => {
    const result = buildPrimarySources([
      record({ source_org_name: "Zeta Org", source_url: "https://z.org" }),
      record({ source_org_name: "alpha org", source_url: "https://a.org" }),
      record({ source_org_name: "Beta Org", source_url: "https://b.org" }),
    ]);
    expect(result.map((s) => s.organization)).toEqual([
      "alpha org",
      "Beta Org",
      "Zeta Org",
    ]);
  });

  it("tolerates an unparseable date without throwing", () => {
    const result = buildPrimarySources([
      record({
        source_org_name: "CUNY",
        source_url: "https://cuny.edu/a",
        last_verified_at: "not-a-date",
      }),
      record({
        source_org_name: "CUNY",
        source_url: "https://cuny.edu/a",
        last_verified_at: "2026-04-01",
      }),
    ]);
    // The parseable date wins over the unparseable one.
    expect(result[0].lastVerified).toBe("2026-04-01");
  });
});

describe("buildPrimarySources — dev seed regression", () => {
  it("produces valid, deduplicated sources from data/seed.dev.json", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const seedPath = resolve(here, "../../data/seed.dev.json");
    const records = JSON.parse(readFileSync(seedPath, "utf8")) as SeedRecord[];

    const sources = buildPrimarySources(records);

    // At least one source, and never more sources than entries.
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.length).toBeLessThanOrEqual(records.length);

    // Every source has a non-empty org, a valid URL, and a positive count; the
    // total count across sources equals the number of seed records.
    let totalCount = 0;
    for (const source of sources) {
      expect(source.organization.length).toBeGreaterThan(0);
      expect(() => new URL(source.url)).not.toThrow();
      expect(source.entryCount).toBeGreaterThan(0);
      totalCount += source.entryCount;
    }
    expect(totalCount).toBe(records.length);

    // Sorted ascending by organization (case-insensitive).
    const orgs = sources.map((s) => s.organization.toLowerCase());
    expect([...orgs].sort()).toEqual(orgs);
  });
});

describe("canonicalSourceUrl", () => {
  it("collapses per-record NYC Open Data API links to the dataset page", () => {
    expect(
      canonicalSourceUrl(
        "https://data.cityofnewyork.us/resource/kpav-sd4t.json?job_id=123",
      ),
    ).toBe("https://data.cityofnewyork.us/d/kpav-sd4t");
  });

  it("leaves other URLs unchanged", () => {
    const url = "https://www.nyc.gov/site/dycd/page.page?x=1";
    expect(canonicalSourceUrl(url)).toBe(url);
    expect(canonicalSourceUrl("not a url")).toBe("not a url");
  });

  it("lets many postings from one dataset count as one source", () => {
    const rows = ["1", "2", "3"].map((id) => ({
      source_org_name: "NYC Open Data: Jobs NYC Postings",
      source_url: canonicalSourceUrl(
        `https://data.cityofnewyork.us/resource/kpav-sd4t.json?job_id=${id}`,
      ),
      last_verified_at: "2026-12-04",
    }));
    const sources = buildPrimarySources(rows);
    expect(sources).toHaveLength(1);
    expect(sources[0]?.entryCount).toBe(3);
  });
});
