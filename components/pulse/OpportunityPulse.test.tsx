import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { PublicPulseEvent } from "@/lib/intelligence/queries";
import {
  OpportunityPulse,
  PulseEmpty,
  PulseError,
  PulseLoading,
} from "./OpportunityPulse";
import { DemoDataBanner, UnknownValue } from "./primitives";

const eventTypes: PublicPulseEvent["eventType"][] = [
  "newly_verified",
  "applications_opened",
  "deadline_changed",
  "closing_soon",
];

describe("Opportunity Pulse visual states", () => {
  it.each(eventTypes)(
    "renders the %s event with evidence and a detail link",
    (eventType) => {
      const html = renderToStaticMarkup(
        <OpportunityPulse events={[event(eventType)]} />,
      );
      expect(html).toContain("Synthetic Opportunity");
      expect(html).toContain("Synthetic Official Source");
      expect(html).toContain("/directory/00000000-0000-4000-8000-000000000001");
      expect(html).toContain("Verified");
    },
  );

  it("renders an honest empty state without synthetic fallback content", () => {
    const html = renderToStaticMarkup(<OpportunityPulse events={[]} />);
    expect(html).toContain("No recent verified changes yet");
    expect(html).not.toContain("Synthetic Opportunity");
  });

  it("renders explicit unknown, loading, error, and demo states", () => {
    expect(renderToStaticMarkup(<UnknownValue value={null} />)).toContain(
      "Not confirmed",
    );
    expect(renderToStaticMarkup(<PulseLoading />)).toContain(
      "Loading Opportunity Pulse",
    );
    expect(renderToStaticMarkup(<PulseError />)).toContain("could not load");
    expect(renderToStaticMarkup(<PulseEmpty />)).toContain("stays quiet");
    expect(renderToStaticMarkup(<DemoDataBanner />)).toContain("Demo data");
  });
});

function event(eventType: PublicPulseEvent["eventType"]): PublicPulseEvent {
  return {
    id: eventType,
    entryId: "00000000-0000-4000-8000-000000000001",
    eventType,
    publicSummary: "Synthetic change for component testing.",
    changedFields: {},
    evidenceDate: new Date("2030-01-10T00:00:00Z"),
    sourceName: "Synthetic Official Source",
    approvedAt: new Date("2030-01-10T00:00:00Z"),
    programName: "Synthetic Opportunity",
    organizationName: "Synthetic Provider",
    applicationStatus: "Open",
    deadline: null,
    compensation: "Not confirmed",
    deliveryFormat: "Hybrid",
  };
}
