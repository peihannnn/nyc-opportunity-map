import { describe, expect, it } from "vitest";
import { buildAtlasDemoEvents } from "./fixtures";
import {
  buildDailyActivity,
  dateKeyInZone,
  filterEventsForDate,
  filterEventsForPulse,
  getIndustryDistribution,
  getUniqueOrganizerCount,
} from "./pulse";
import type { AtlasEvent } from "./types";

function event(overrides: Partial<AtlasEvent> = {}): AtlasEvent {
  return {
    id: "event-1",
    cityId: "nyc",
    title: "Demo event",
    industry: "AI",
    startsAt: "2026-12-02T02:00:00.000Z",
    endsAt: "2026-12-02T04:00:00.000Z",
    timeZone: "America/New_York",
    organizer: "Demo organizer",
    eventType: "workshop",
    source: { name: "Demo fixture", url: "https://example.org/demo" },
    verificationState: "synthetic-demo",
    venueLabel: "Illustrative demo venue",
    illustrativeArea: "Demo area",
    venueCoordinates: [-74, 40.7],
    network: {
      organizerId: "demo-organizer",
      seriesId: "demo-series",
      crossCityProgramId: "demo-program",
      company: "Demo company",
      learningResource: "Demo learning resource",
      careerOpportunity: "Demo career opportunity",
      relatedEventIds: [],
    },
    registrationUrl: "https://example.org/demo-event",
    description: "Synthetic fixture only.",
    ...overrides,
  };
}

describe("City Atlas pulse data", () => {
  it("groups events by their city-local calendar date", () => {
    expect(dateKeyInZone("2026-12-02T02:00:00.000Z", "America/New_York")).toBe(
      "2026-12-01",
    );
    expect(
      dateKeyInZone("2026-12-02T02:00:00.000Z", "America/Los_Angeles"),
    ).toBe("2026-12-01");
  });

  it("builds a complete daily histogram including dates with no events", () => {
    const activity = buildDailyActivity(
      [event(), event({ id: "event-2", startsAt: "2026-12-04T02:00:00.000Z" })],
      "2026-12-01",
      3,
    );
    expect(activity).toEqual([
      { dateKey: "2026-12-01", eventCount: 1 },
      { dateKey: "2026-12-02", eventCount: 0 },
      { dateKey: "2026-12-03", eventCount: 1 },
    ]);
  });

  it("applies city, industry, range and selected-date filters consistently", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const events = [
      event(),
      event({
        id: "event-2",
        cityId: "san-francisco",
        timeZone: "America/Los_Angeles",
        industry: "Technology",
        organizer: "Other demo organizer",
      }),
      event({
        id: "event-3",
        startsAt: "2027-01-02T02:00:00.000Z",
      }),
    ];
    const rangeEvents = filterEventsForPulse(events, {
      now,
      windowDays: 30,
      cityId: "nyc",
      industry: "AI",
    });
    const selectedDateEvents = filterEventsForDate(rangeEvents, "2026-12-01");

    expect(rangeEvents.map((item) => item.id)).toEqual(["event-1"]);
    expect(selectedDateEvents.map((item) => item.id)).toEqual(["event-1"]);
    expect(getUniqueOrganizerCount(rangeEvents)).toBe(1);
    expect([...getIndustryDistribution(rangeEvents)]).toEqual([["AI", 1]]);
  });

  it("uses the same local calendar days for the window and histogram", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const events = [
      event({ startsAt: "2026-12-07T20:00:00.000Z" }),
      event({ id: "event-after-window", startsAt: "2026-12-08T20:00:00.000Z" }),
    ];
    const rangeEvents = filterEventsForPulse(events, {
      now,
      windowDays: 7,
      cityId: "nyc",
      industry: "All industries",
    });
    const days = buildDailyActivity(rangeEvents, "2026-12-01", 7);

    expect(rangeEvents.map((item) => item.id)).toEqual(["event-1"]);
    expect(days.reduce((total, day) => total + day.eventCount, 0)).toBe(
      rangeEvents.length,
    );
  });

  it("keeps fixture provenance and event fields explicitly synthetic", () => {
    const [sample] = buildAtlasDemoEvents(new Date("2026-12-01T12:00:00.000Z"));
    expect(sample.verificationState).toBe("synthetic-demo");
    expect(sample.source.name).toContain("synthetic");
    expect(sample.endsAt > sample.startsAt).toBe(true);
    expect(sample.timeZone).toBe("America/New_York");
    expect(sample.organizer).toContain("Demo");
    expect(sample.venueCoordinates).toHaveLength(2);
  });

  it("provides 60-100 deterministic demo events per city", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const first = buildAtlasDemoEvents(now);
    const second = buildAtlasDemoEvents(now);
    expect(first).toHaveLength(216);
    expect(first).toEqual(second);
    for (const cityId of ["nyc", "san-francisco", "las-vegas"] as const) {
      expect(first.filter((item) => item.cityId === cityId)).toHaveLength(72);
    }
    expect(
      first.every((item) => item.verificationState === "synthetic-demo"),
    ).toBe(true);
  });

  it("keeps timeline bins and map date selections inside each filter combination", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const events = buildAtlasDemoEvents(now);
    for (const cityId of ["nyc", "san-francisco", "las-vegas"] as const) {
      const timeZone =
        cityId === "nyc" ? "America/New_York" : "America/Los_Angeles";
      for (const windowDays of [7, 30, 90] as const) {
        for (const industryFilter of [
          "All industries",
          "AI",
          "Technology",
          "Finance",
          "Startups",
        ] as const) {
          const rangeEvents = filterEventsForPulse(events, {
            now,
            windowDays,
            cityId,
            industry: industryFilter,
            timeZone,
          });
          const timeline = buildDailyActivity(
            rangeEvents,
            dateKeyInZone(now, timeZone),
            windowDays,
            timeZone,
          );
          expect(timeline.reduce((sum, day) => sum + day.eventCount, 0)).toBe(
            rangeEvents.length,
          );
          expect(
            [...getIndustryDistribution(rangeEvents).values()].reduce(
              (sum, count) => sum + count,
              0,
            ),
          ).toBe(rangeEvents.length);

          for (const day of timeline) {
            const selectedDate = filterEventsForDate(
              rangeEvents,
              day.dateKey,
              timeZone,
            );
            expect(selectedDate).toHaveLength(day.eventCount);
            expect(
              selectedDate.every(
                (item) =>
                  item.cityId === cityId &&
                  (industryFilter === "All industries" ||
                    item.industry === industryFilter),
              ),
            ).toBe(true);
          }
        }
      }
    }
  });
});
