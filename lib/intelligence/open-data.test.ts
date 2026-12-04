import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

import type { SourceRegistry } from "@/lib/db/schema";
import {
  JOBS_NYC_URL,
  jobsNycRequest,
  normalizeJobsNycRow,
  parseJobsDeadline,
} from "./adapters/jobs-nyc";
import { fetchOpenDataPages } from "./adapters/open-data";
import {
  SBS_COURSES_URL,
  normalizeSbsCourseRow,
  parseCourseCost,
  sbsCoursesRequest,
  stableCourseKey,
} from "./adapters/sbs-courses";
import { diffSourceCandidate } from "./diff";

const jobs = fixture("jobs-nyc-real.json");
const courses = fixture("sbs-courses-real.json");

describe("Jobs NYC real-row fixture", () => {
  it("normalizes external postings, null deadlines, and decimal salary", () => {
    expect(jobs).toHaveLength(10);
    const candidates = jobs.map(normalizeJobsNycRow);
    expect(
      candidates.every((candidate) => candidate.sourceKind === "jobs-nyc"),
    ).toBe(true);
    expect(
      candidates.some(
        (candidate) => candidate.fields.post_until === "Not confirmed",
      ),
    ).toBe(true);
    expect(
      candidates.some(
        (candidate) =>
          (candidate.fields.pay as { from: number }).from === 19.3214,
      ),
    ).toBe(true);
    expect(candidates[0].fields).not.toHaveProperty("apply_url");
    expect(() =>
      normalizeJobsNycRow({ ...jobs[0], posting_type: "Internal" }),
    ).toThrow();
    expect(parseJobsDeadline("31-FEB-2027")).toBe("Not confirmed");
  });

  it("flags deadline and pay changes as material and identifies closure", () => {
    const before = normalizeJobsNycRow(jobs[0]);
    const after = normalizeJobsNycRow({
      ...jobs[0],
      post_until: "18-DEC-2026",
      salary_range_from: "65000",
    });
    const diff = diffSourceCandidate(after, before);
    expect(diff.classification).toBe("updated");
    expect(diff.materialFields).toEqual(["pay", "post_until"]);
    expect(diffSourceCandidate(null, before).classification).toBe("closed");
    const reordered = {
      ...before,
      fields: {
        ...before.fields,
        pay: {
          frequency: (before.fields.pay as { frequency: string }).frequency,
          to: (before.fields.pay as { to: number }).to,
          from: (before.fields.pay as { from: number }).from,
        },
      },
    };
    expect(diffSourceCandidate(reordered, before).classification).toBe(
      "no_change",
    );
  });
});

describe("SBS real-row fixture", () => {
  it("normalizes course costs and HTML prerequisites without personal data", () => {
    expect(courses).toHaveLength(10);
    expect(courses.some((row) => !row.website)).toBe(true);
    const candidate = normalizeSbsCourseRow(courses[0]);
    expect(candidate.fields.cost).toBe(3500);
    expect(candidate.fields.prerequisites).not.toContain("<p>");
    expect(candidate.fields.website).toBeNull();
    expect(JSON.stringify(candidate)).not.toMatch(
      /contact_firstname|contact_lastname|fax/,
    );
    expect(sbsCoursesRequest.select).not.toEqual(
      expect.arrayContaining(["contact_firstname", "contact_lastname", "fax"]),
    );
    expect(parseCourseCost("Check with school")).toBe("Not confirmed");
    expect(parseCourseCost("$3,500.00")).toBe(3500);
  });

  it("uses a stable normalized key and flags cost changes", () => {
    expect(stableCourseKey(courses[0])).toBe(
      stableCourseKey({
        ...courses[0],
        organization_name: `  ${courses[0].organization_name.toUpperCase()}  `,
      }),
    );
    const before = normalizeSbsCourseRow(courses[0]);
    const after = normalizeSbsCourseRow({ ...courses[0], cost_total: "3600" });
    expect(diffSourceCandidate(after, before).materialFields).toEqual(["cost"]);
  });
});

describe("Open Data fetch", () => {
  it("pages with an allowlist and retries a 5xx response", async () => {
    let calls = 0;
    const fetcher = vi.fn(
      async (url: string | URL | Request, init?: RequestInit) => {
        calls++;
        const requestUrl = new URL(String(url));
        expect(init?.signal).toBeDefined();
        expect(init?.headers).toMatchObject({
          "User-Agent": expect.stringContaining("OpportunityMap"),
        });
        expect(requestUrl.searchParams.get("$select")).toBe(
          jobsNycRequest.select.join(","),
        );
        if (calls === 1) return new Response("error", { status: 503 });
        return new Response(JSON.stringify(jobs.slice(0, 1)), {
          headers: { "content-type": "application/json" },
        });
      },
    ) as typeof fetch;
    const source = {
      active: true,
      canonicalUrl: JOBS_NYC_URL,
    } as SourceRegistry;
    const pages = await fetchOpenDataPages(
      source,
      { ...jobsNycRequest, limit: 2 },
      { fetcher },
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(pages[0].rows).toHaveLength(1);
    expect(pages[0].capture.body).toContain(jobs[0].job_id);
    expect(SBS_COURSES_URL).toContain("fgq8-am2v");
  });
});

function fixture(name: string): Record<string, string>[] {
  return JSON.parse(
    readFileSync(
      resolve(process.cwd(), "lib/intelligence/fixtures", name),
      "utf8",
    ),
  );
}
