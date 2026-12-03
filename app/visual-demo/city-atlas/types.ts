export const INDUSTRIES = ["AI", "Technology", "Finance", "Startups"] as const;
export type Industry = (typeof INDUSTRIES)[number];

export type CityId = "nyc" | "san-francisco" | "las-vegas";

export interface CityConfiguration {
  id: CityId;
  name: string;
  region: string;
  center: [longitude: number, latitude: number];
  cityZoom: number;
  timeZone: string;
  livingCityModule?: string;
}

export type EventType = "conference" | "networking" | "workshop" | "talk";
export type VerificationState = "synthetic-demo" | "unverified" | "verified";

/** Demo contract only. It is intentionally separate from the database model. */
export interface AtlasEvent {
  id: string;
  cityId: CityId;
  title: string;
  industry: Industry;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  organizer: string;
  eventType: EventType;
  source: { name: string; url: string | null };
  verificationState: VerificationState;
  venueLabel: string;
  illustrativeArea: string;
  venueCoordinates: [longitude: number, latitude: number];
  network: {
    organizerId: string;
    seriesId: string;
    crossCityProgramId: string;
    company: string;
    learningResource: string;
    careerOpportunity: string;
    relatedEventIds: string[];
  };
  description: string;
}

export type AtlasConnectionType =
  "shared-organizer" | "conference-series" | "cross-city-program";

export interface AtlasConnection {
  id: string;
  fromEventId: string;
  toEventId: string;
  type: AtlasConnectionType;
  label: string;
  industry: Industry;
}

export interface ActivityColumn {
  id: string;
  cityId: CityId;
  area: string;
  industry: Industry;
  count: number;
  heightMeters: number;
  position: [longitude: number, latitude: number];
  eventIds: string[];
}

export interface DailyActivity {
  dateKey: string;
  eventCount: number;
}

export type ActivityWindowDays = 7 | 30 | 90;
export type ActivityMode = "contours" | "flow" | "towers";

export interface AtlasLayerContract {
  id: "event-contours" | "city-activity" | "city-flow" | "activity-towers";
  input: "filtered-events" | "city-counts" | "explicit-event-links";
  purpose: string;
  minZoom?: number;
  maxZoom?: number;
}
