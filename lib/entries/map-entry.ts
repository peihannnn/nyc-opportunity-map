import type { Entry } from "@/lib/db/schema";

/**
 * The public, map-facing projection of an Entry.
 *
 * The `/api/entries` endpoint returns ONLY these raw, individual Entry fields —
 * the ones the Map View needs to place a marker, label it, and link to the
 * detail page. It deliberately contains NO computed, composite, or
 * multi-indicator numeric field (Requirement 2.5 / Property 10): resource
 * density is derived on the client as a plain count, never shipped as a score.
 *
 * It also omits curation/health fields (`hidden`, `retired`, health-check
 * columns, timestamps) that the public map has no business exposing.
 */
export interface MapEntry {
  id: string;
  programName: string;
  organizationName: string;
  category: string;
  costClassification: string;
  borough: string;
  neighborhood: string | null;
  latitude: number | null;
  longitude: number | null;
}

/**
 * Project a full `Entry` to the public `MapEntry` shape. A pure field pick:
 * it copies raw values and computes nothing.
 */
export function toMapEntry(entry: Entry): MapEntry {
  return {
    id: entry.id,
    programName: entry.programName,
    organizationName: entry.organizationName,
    category: entry.category,
    costClassification: entry.costClassification,
    borough: entry.borough,
    neighborhood: entry.neighborhood,
    latitude: entry.latitude,
    longitude: entry.longitude,
  };
}
