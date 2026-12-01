import type { AtlasLayerContract } from "./types";

/** Shared layer intent for city map modules and the national overview. */
export const ATLAS_LAYER_CONTRACTS: readonly AtlasLayerContract[] = [
  {
    id: "event-clusters",
    sourceId: "atlas-events",
    purpose:
      "Selectable event count clusters with individual markers at close zoom.",
    maxZoom: 9,
  },
  {
    id: "event-points",
    sourceId: "atlas-individual-events",
    purpose: "Selectable individual synthetic event locations.",
  },
  {
    id: "event-heatmap",
    sourceId: "atlas-density",
    purpose:
      "Relative spatial concentration for selected time and industry filters; not a measured geographic density.",
    minZoom: 5,
    maxZoom: 12,
  },
  {
    id: "city-activity",
    sourceId: "atlas-cities",
    purpose: "Filtered event volume by configured city, never a quality score.",
  },
  {
    id: "city-flow",
    sourceId: "atlas-flow",
    purpose:
      "Explicit program, organizer, series, and temporal event relationships.",
  },
  {
    id: "activity-columns",
    sourceId: "atlas-columns",
    purpose:
      "Extruded event counts aggregated by illustrative area and industry.",
  },
  {
    id: "opportunity-network",
    sourceId: "atlas-network-events",
    purpose:
      "Synthetic organizer, company, learning, career, and event relationships.",
  },
] as const;
