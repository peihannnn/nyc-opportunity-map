import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { Entry } from "@/lib/db/schema";

import { EntryCard } from "./EntryCard";
import { EntryDetail } from "./EntryDetail";

function actionableEntry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    programName: "Youth Tech Internship",
    organizationName: "NYC Future Works",
    description: "A paid technology internship for young New Yorkers.",
    category: "Career-Readiness Programs",
    stageEligibility: ["High School", "College Student"],
    costClassification: "Free",
    borough: "Citywide",
    neighborhood: null,
    tags: ["technology", "internship"],
    latitude: null,
    longitude: null,
    eligibilityNotes: "Open to NYC residents ages 16–21.",
    applicationStatus: "Open",
    deadlineType: "Fixed date",
    applicationDeadline: new Date("2026-04-15T00:00:00Z"),
    directNextStepUrl: "https://example.org/internship/apply",
    scheduleSummary: "Monday–Thursday, 9 AM–3 PM",
    deliveryFormat: "In person",
    compensationSummary: "$18 per hour",
    websiteUrl: "https://example.org/internship",
    sourceOrgName: "NYC Future Works",
    sourceUrl: "https://example.org/internship/source",
    lastVerifiedAt: new Date("2026-03-20T00:00:00Z"),
    hidden: false,
    retired: false,
    healthCheckStatus: "ok",
    healthCheckCode: 200,
    healthLastOkAt: new Date("2026-03-21T00:00:00Z"),
    createdAt: new Date("2026-03-20T00:00:00Z"),
    updatedAt: new Date("2026-03-20T00:00:00Z"),
    ...overrides,
  };
}

describe("actionable listing critical flow", () => {
  it("shows decision facts and the official next step on cards and details", () => {
    const entry = actionableEntry();
    const card = renderToStaticMarkup(<EntryCard entry={entry} />);
    const detail = renderToStaticMarkup(<EntryDetail entry={entry} />);

    for (const html of [card, detail]) {
      expect(html).toContain("Open");
      expect(html).toContain("Apr 15, 2026");
      expect(html).toContain("Monday–Thursday, 9 AM–3 PM");
      expect(html).toContain("In person");
      expect(html).toContain("$18 per hour");
      expect(html).toContain("https://example.org/internship/apply");
      expect(html).toContain("Apply or enroll");
    }
  });

  it("shows explicit not-confirmed states instead of a dead action", () => {
    const entry = actionableEntry({
      applicationStatus: "Not confirmed",
      deadlineType: "Not confirmed",
      applicationDeadline: null,
      directNextStepUrl: null,
      scheduleSummary: "Not confirmed",
      deliveryFormat: "Not confirmed",
      compensationSummary: "Not confirmed",
    });
    const card = renderToStaticMarkup(<EntryCard entry={entry} />);
    const detail = renderToStaticMarkup(<EntryDetail entry={entry} />);

    expect(card).toContain("Next step not confirmed");
    expect(detail).toContain("Direct next step: Not confirmed");
    expect(card).not.toContain("Apply or enroll");
  });
});
