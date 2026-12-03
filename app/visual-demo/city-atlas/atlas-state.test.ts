import { describe, expect, it } from "vitest";
import { buildAtlasDemoEvents } from "./fixtures";
import { atlasViewReducer, INITIAL_ATLAS_VIEW_STATE } from "./atlas-state";

describe("City Atlas view state", () => {
  const event = buildAtlasDemoEvents(new Date("2026-12-01T12:00:00.000Z"))[0];

  it("keeps city, filters, selected date and selection transitions in one state", () => {
    const nyc = atlasViewReducer(INITIAL_ATLAS_VIEW_STATE, {
      type: "industry/set",
      industry: "Finance",
    });
    const range = atlasViewReducer(nyc, { type: "range/set", days: 7 });
    const day = atlasViewReducer(range, {
      type: "date/select",
      date: "2026-12-10",
    });
    const selected = atlasViewReducer(day, {
      type: "event/select",
      event,
      date: "2026-12-10",
    });

    expect(selected).toMatchObject({
      cityId: event.cityId,
      compare: false,
      industry: "Finance",
      rangeDays: 7,
      selectedDate: "2026-12-10",
      selectedEvent: event,
      playing: false,
      mobileSheet: "details",
    });
  });

  it("clears date-specific selection when scope changes and resets to the full range", () => {
    const selectedDay = atlasViewReducer(INITIAL_ATLAS_VIEW_STATE, {
      type: "date/select",
      date: "2026-12-10",
    });
    const compare = atlasViewReducer(selectedDay, {
      type: "comparison/set",
      enabled: true,
    });
    const reset = atlasViewReducer(compare, { type: "timeline/reset" });
    expect(compare).toMatchObject({
      compare: true,
      selectedDate: null,
      selectedEvent: null,
    });
    expect(reset).toMatchObject({
      compare: true,
      selectedDate: null,
      selectedEvent: null,
      selectedHotspot: null,
      playing: false,
    });
  });

  it("keeps playback active while advancing the selected day", () => {
    const playing = atlasViewReducer(INITIAL_ATLAS_VIEW_STATE, {
      type: "playback/set",
      playing: true,
    });
    const tick = atlasViewReducer(playing, {
      type: "date/select",
      date: "2026-12-10",
      playback: true,
    });
    expect(tick).toMatchObject({ selectedDate: "2026-12-10", playing: true });
  });
});
