import type {
  ActivityMode,
  ActivityWindowDays,
  AtlasEvent,
  CityId,
  Industry,
} from "./types";

export type AtlasMobileSheet = "pulse" | "results" | "details";

export interface AtlasViewState {
  cityId: CityId;
  compare: boolean;
  industry: Industry | "All industries";
  rangeDays: ActivityWindowDays;
  selectedDate: string | null;
  mode: ActivityMode;
  selectedEvent: AtlasEvent | null;
  selectedHotspot: { coordinates: [number, number]; eventIds: string[] } | null;
  playing: boolean;
  mobileSheet: AtlasMobileSheet;
  filtersOpen: boolean;
  explored: boolean;
}

export const INITIAL_ATLAS_VIEW_STATE: AtlasViewState = {
  cityId: "nyc",
  compare: false,
  industry: "All industries",
  rangeDays: 30,
  selectedDate: null,
  mode: "contours",
  selectedEvent: null,
  selectedHotspot: null,
  playing: false,
  mobileSheet: "pulse",
  filtersOpen: false,
  explored: false,
};

export type AtlasViewAction =
  | { type: "city/select"; cityId: CityId }
  | { type: "comparison/set"; enabled: boolean }
  | { type: "industry/set"; industry: Industry | "All industries" }
  | { type: "range/set"; days: ActivityWindowDays }
  | { type: "date/select"; date: string | null; playback?: boolean }
  | { type: "mode/set"; mode: ActivityMode }
  | { type: "event/select"; event: AtlasEvent; date: string }
  | { type: "event/clear" }
  | { type: "hotspot/select"; hotspot: AtlasViewState["selectedHotspot"] }
  | { type: "playback/set"; playing: boolean }
  | { type: "timeline/reset" }
  | { type: "mobile-sheet/set"; sheet: AtlasMobileSheet }
  | { type: "filters/toggle" }
  | { type: "filters/close" }
  | { type: "exploration/mark" };

export function atlasViewReducer(
  state: AtlasViewState,
  action: AtlasViewAction,
): AtlasViewState {
  switch (action.type) {
    case "city/select":
      return {
        ...state,
        cityId: action.cityId,
        compare: false,
        selectedDate: null,
        selectedEvent: null,
        selectedHotspot: null,
        playing: false,
        explored: true,
      };
    case "comparison/set":
      return {
        ...state,
        compare: action.enabled,
        selectedDate: null,
        selectedEvent: null,
        selectedHotspot: null,
        playing: false,
        explored: true,
      };
    case "industry/set":
      return {
        ...state,
        industry: action.industry,
        selectedDate: null,
        selectedEvent: null,
        selectedHotspot: null,
        playing: false,
        explored: true,
      };
    case "range/set":
      return {
        ...state,
        rangeDays: action.days,
        selectedDate: null,
        selectedEvent: null,
        selectedHotspot: null,
        playing: false,
        explored: true,
      };
    case "date/select":
      return {
        ...state,
        selectedDate: action.date,
        selectedEvent: null,
        selectedHotspot: null,
        playing: action.playback ? state.playing : false,
        explored: true,
      };
    case "mode/set":
      return { ...state, mode: action.mode, explored: true };
    case "event/select":
      return {
        ...state,
        cityId: action.event.cityId,
        compare: false,
        selectedDate: action.date,
        selectedEvent: action.event,
        selectedHotspot: null,
        playing: false,
        mobileSheet: "details",
        explored: true,
      };
    case "event/clear":
      return { ...state, selectedEvent: null };
    case "hotspot/select":
      return {
        ...state,
        selectedHotspot: action.hotspot,
        selectedEvent: null,
        mobileSheet: action.hotspot ? "details" : state.mobileSheet,
        explored: true,
      };
    case "playback/set":
      return { ...state, playing: action.playing, explored: true };
    case "timeline/reset":
      return {
        ...state,
        selectedDate: null,
        selectedEvent: null,
        selectedHotspot: null,
        playing: false,
      };
    case "mobile-sheet/set":
      return { ...state, mobileSheet: action.sheet };
    case "filters/toggle":
      return { ...state, filtersOpen: !state.filtersOpen };
    case "filters/close":
      return { ...state, filtersOpen: false };
    case "exploration/mark":
      return { ...state, explored: true };
  }
}
