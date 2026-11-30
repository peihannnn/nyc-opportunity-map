import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";

import { EntryDetail } from "./EntryDetail";
import type { Entry } from "@/lib/db/schema";
import { BOROUGHS, CATEGORIES, COSTS, STAGES } from "@/lib/seed/types";

/**
 * Feature: opportunity-map, Property 8: entry-detail-completeness
 *
 * Property 8: Entry detail completeness — all required fields present.
 *
 * For any valid Entry, rendering `EntryDetail` must include every required
 * field verbatim, with nothing transformed or omitted (Requirement 1.5, 1.7,
 * 4.1): program name, organization, description, eligibility notes, cost,
 * location/service area, website URL, source organization, source URL, and the
 * verification date. The component is pure (data in, markup out), so it is
 * rendered to static HTML with `react-dom/server` — no DOM/jsdom required.
 *
 * To make substring assertions robust, the generated text fields draw from a
 * character set that does not include HTML-escaped characters (`<`, `>`, `&`,
 * quotes), so a field's raw value appears in the static markup unescaped.
 */

const NUM_RUNS = 100;

// Printable text drawn ONLY from characters React does not HTML-escape, so a
// field's raw value appears verbatim in the static markup and can be asserted
// as a substring. Excludes `<`, `>`, `&`, `"`, and `'` (all entity-escaped by
// React's server renderer).
const safeText = (minLength: number) =>
  fc
    .stringMatching(/^[A-Za-z0-9 .,:;()/-]+$/)
    .filter((s) => s.trim().length >= minLength);

const isoDateArb = fc
  .date({
    min: new Date("2000-01-01T00:00:00Z"),
    max: new Date("2035-12-31T00:00:00Z"),
  })
  .filter((d) => !Number.isNaN(d.getTime()));

const entryArb: fc.Arbitrary<Entry> = fc.record({
  id: fc.uuid(),
  programName: safeText(1),
  organizationName: safeText(1),
  description: safeText(1),
  category: fc.constantFrom(...CATEGORIES),
  stageEligibility: fc.uniqueArray(fc.constantFrom(...STAGES), {
    minLength: 1,
  }),
  costClassification: fc.constantFrom(...COSTS),
  borough: fc.constantFrom(...BOROUGHS),
  neighborhood: fc.option(safeText(1), { nil: null }),
  tags: fc.option(fc.array(safeText(1), { maxLength: 4 }), { nil: null }),
  latitude: fc.option(fc.double({ min: -90, max: 90, noNaN: true }), {
    nil: null,
  }),
  longitude: fc.option(fc.double({ min: -180, max: 180, noNaN: true }), {
    nil: null,
  }),
  eligibilityNotes: fc.option(safeText(1), { nil: null }),
  applicationStatus: fc.constantFrom(
    "Open",
    "Rolling",
    "Upcoming",
    "Closed",
    "Not confirmed",
  ),
  deadlineType: fc.constant("Not confirmed"),
  applicationDeadline: fc.constant(null),
  directNextStepUrl: fc.option(fc.webUrl(), { nil: null }),
  scheduleSummary: safeText(1),
  deliveryFormat: fc.constantFrom(
    "In person",
    "Hybrid",
    "Remote",
    "Not confirmed",
  ),
  compensationSummary: safeText(1),
  websiteUrl: fc.webUrl(),
  sourceOrgName: safeText(1),
  sourceUrl: fc.webUrl(),
  lastVerifiedAt: isoDateArb,
  hidden: fc.constant(false),
  retired: fc.constant(false),
  healthCheckStatus: fc.constant(null),
  healthCheckCode: fc.constant(null),
  healthLastOkAt: fc.constant(null),
  createdAt: isoDateArb,
  updatedAt: isoDateArb,
});

/**
 * Escape a value the way React's server renderer escapes text and attribute
 * content, so a URL containing `&` (which becomes `&amp;` in the rendered
 * href) still matches. This asserts the value is PRESENT and rendered, without
 * being fooled by legitimate HTML entity-encoding.
 */
function htmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

/** The formatted verification date exactly as the component renders it. */
function formattedDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

describe("Property 8: entry detail renders every required field", () => {
  it("includes all required fields verbatim for any valid entry", () => {
    fc.assert(
      fc.property(entryArb, (entry) => {
        const html = renderToStaticMarkup(<EntryDetail entry={entry} />);

        // 1. program name
        expect(html).toContain(entry.programName);
        // 2. organization name
        expect(html).toContain(entry.organizationName);
        // 3. description (verbatim)
        expect(html).toContain(entry.description);
        // 4. cost classification
        expect(html).toContain(entry.costClassification);
        // 5. category
        expect(html).toContain(entry.category);
        // 6. location / service area (neighborhood when present, else borough)
        expect(html).toContain(entry.borough);
        if (entry.neighborhood) {
          expect(html).toContain(entry.neighborhood);
        }
        // 7. eligible stages (each one)
        for (const stage of entry.stageEligibility) {
          expect(html).toContain(stage);
        }
        // 8. website URL (as an href; `&` is rendered as the `&amp;` entity)
        expect(html).toContain(htmlEscape(entry.websiteUrl));
        // 9. source organization + source URL (Source Record)
        expect(html).toContain(entry.sourceOrgName);
        expect(html).toContain(htmlEscape(entry.sourceUrl));
        // 10. verification date (both machine and human readable)
        expect(html).toContain(entry.lastVerifiedAt.toISOString());
        expect(html).toContain(formattedDate(entry.lastVerifiedAt));

        expect(html).toContain(entry.applicationStatus);
        expect(html).toContain(entry.scheduleSummary);
        expect(html).toContain(entry.deliveryFormat);
        expect(html).toContain(entry.compensationSummary);
        if (entry.directNextStepUrl) {
          expect(html).toContain(htmlEscape(entry.directNextStepUrl));
        } else {
          expect(html).toContain("Direct next step: Not confirmed");
        }

        // Eligibility notes, when present, appear verbatim (not paraphrased).
        if (entry.eligibilityNotes) {
          expect(html).toContain(entry.eligibilityNotes);
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });
});
