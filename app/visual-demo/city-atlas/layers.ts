import type { AtlasLayerContract } from "./types";

/** Shared intent for City Atlas map and relationship layers. */
export const ATLAS_LAYER_CONTRACTS: readonly AtlasLayerContract[] = [
  {
    id: "event-contours",
    input: "filtered-events",
    purpose:
      "Count-labeled activity cells aggregated from filtered demo records; no continuous surface is inferred.",
  },
  {
    id: "city-activity",
    input: "city-counts",
    purpose: "Filtered event counts by city, never a quality score.",
  },
  {
    id: "city-flow",
    input: "explicit-event-links",
    purpose:
      "Explicit synthetic organizer, series, and cross-city program links.",
  },
  {
    id: "activity-towers",
    input: "filtered-events",
    purpose: "Extruded columns scaled to filtered event counts.",
  },
] as const;
