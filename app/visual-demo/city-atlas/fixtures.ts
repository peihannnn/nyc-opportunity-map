import { CITY_BY_ID } from "./cities";
import type { AtlasEvent, CityId, EventType, Industry } from "./types";

type Anchor = { name: string; coordinates: [number, number] };

// Illustrative points are placed on land around each city. These are not
// venue addresses and labels never claim a real event location.
const CITY_ANCHORS: Record<CityId, Anchor[]> = {
  nyc: [
    { name: "Midtown", coordinates: [-73.9855, 40.7549] },
    { name: "Chelsea", coordinates: [-73.9997, 40.7465] },
    { name: "Flatiron", coordinates: [-73.9896, 40.7403] },
    { name: "Lower Manhattan", coordinates: [-74.006, 40.7116] },
    { name: "Long Island City", coordinates: [-73.9482, 40.7448] },
    { name: "Downtown Brooklyn", coordinates: [-73.9866, 40.6935] },
    { name: "Williamsburg", coordinates: [-73.9574, 40.7132] },
    { name: "Harlem", coordinates: [-73.9442, 40.8116] },
    { name: "South Bronx", coordinates: [-73.918, 40.8224] },
  ],
  "san-francisco": [
    { name: "Financial District", coordinates: [-122.401, 37.791] },
    { name: "SoMa", coordinates: [-122.405, 37.778] },
    { name: "Mission", coordinates: [-122.414, 37.759] },
    { name: "Hayes Valley", coordinates: [-122.424, 37.776] },
    { name: "Civic Center", coordinates: [-122.418, 37.779] },
    { name: "Dogpatch", coordinates: [-122.389, 37.758] },
    { name: "Marina", coordinates: [-122.438, 37.801] },
    { name: "Richmond", coordinates: [-122.469, 37.778] },
    { name: "North Beach", coordinates: [-122.409, 37.8] },
  ],
  "las-vegas": [
    { name: "Downtown", coordinates: [-115.1398, 36.1699] },
    { name: "Arts District", coordinates: [-115.15, 36.155] },
    { name: "Las Vegas Strip", coordinates: [-115.172, 36.114] },
    { name: "Convention District", coordinates: [-115.154, 36.1305] },
    { name: "Chinatown", coordinates: [-115.224, 36.126] },
    { name: "Summerlin", coordinates: [-115.296, 36.167] },
    { name: "Henderson", coordinates: [-115.037, 36.0395] },
    { name: "UNLV Area", coordinates: [-115.141, 36.108] },
    { name: "Southwest Valley", coordinates: [-115.25, 36.083] },
  ],
};

const INDUSTRY_SEQUENCE: Industry[] = [
  "AI",
  "Technology",
  "Startups",
  "Finance",
  "AI",
  "Technology",
  "Startups",
  "Finance",
  "AI",
];
const EVENT_TITLES: Record<Industry, string[]> = {
  AI: [
    "Applied AI Forum",
    "Responsible Systems Lab",
    "Machine Learning Exchange",
  ],
  Technology: [
    "Product Systems Night",
    "Cloud Builders Session",
    "Open Source Assembly",
  ],
  Finance: [
    "Markets & Models",
    "Future of Capital Roundtable",
    "Fintech Operators Forum",
  ],
  Startups: [
    "Early Stage Exchange",
    "Founder Field Notes",
    "Venture Studio Session",
  ],
};
const EVENT_TYPES: EventType[] = [
  "conference",
  "networking",
  "workshop",
  "talk",
];

/** Deterministic fictional activity only; geographic basemap data is real. */
export function buildAtlasDemoEvents(now = new Date()): AtlasEvent[] {
  const generated = (Object.keys(CITY_ANCHORS) as CityId[]).flatMap(
    (cityId) => {
      const city = CITY_BY_ID[cityId];
      const anchors = CITY_ANCHORS[cityId];
      return Array.from({ length: 72 }, (_, index) => {
        const industry =
          INDUSTRY_SEQUENCE[
            (index * 5 + cityId.length) % INDUSTRY_SEQUENCE.length
          ];
        const anchor =
          anchors[
            (index * 7 + Math.floor(index / anchors.length)) % anchors.length
          ];
        const dayOffset = (index * 11 + cityId.length * 3) % 90;
        const eventDateKey = addDaysToDateKey(
          dateKeyInZone(now, city.timeZone),
          dayOffset,
        );
        const startsAt = atTimeInZone(
          eventDateKey,
          18 + (index % 3),
          city.timeZone,
        );
        const endsAt = new Date(startsAt);
        endsAt.setUTCHours(endsAt.getUTCHours() + 2);
        const titleList = EVENT_TITLES[industry];
        const cityLabel = cityId === "nyc" ? "New York" : city.name;
        const jitter = jitterFor(cityId, index);
        return {
          id: `${cityId}-demo-${String(index + 1).padStart(2, "0")}`,
          cityId,
          title: `Demo: ${titleList[index % titleList.length]} ${String(Math.floor(index / titleList.length) + 1).padStart(2, "0")}`,
          industry,
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          timeZone: city.timeZone,
          organizer: `Demo ${cityLabel} Organizer ${String((index % 12) + 1).padStart(2, "0")}`,
          eventType: EVENT_TYPES[index % EVENT_TYPES.length],
          source: {
            name: "City Atlas synthetic fixture",
            url: "https://example.org/demo-source",
          },
          verificationState: "synthetic-demo",
          venueLabel: `Illustrative map point · ${cityLabel}`,
          illustrativeArea: anchor.name,
          venueCoordinates: [
            anchor.coordinates[0] + jitter[0],
            anchor.coordinates[1] + jitter[1],
          ],
          registrationUrl: "https://example.org/demo-event",
          description: `Fictional ${industry.toLowerCase()} event placed near ${anchor.name} to demonstrate the City Atlas. This is not a real listing or venue.`,
        } satisfies Omit<AtlasEvent, "network">;
      });
    },
  );
  return generated.map((event) => {
    const index = Number(event.id.slice(-2)) - 1;
    const cityLabel =
      event.cityId === "nyc" ? "New York" : CITY_BY_ID[event.cityId].name;
    const sameOrganizerIndex = (index + 12) % 72;
    const sameOrganizerId = `${event.cityId}-demo-${String(sameOrganizerIndex + 1).padStart(2, "0")}`;
    const crossCityIds = (Object.keys(CITY_ANCHORS) as CityId[])
      .filter((cityId) => cityId !== event.cityId)
      .map((cityId) => `${cityId}-demo-${String(index + 1).padStart(2, "0")}`);
    return {
      ...event,
      network: {
        organizerId: `${event.cityId}-organizer-${index % 12}`,
        seriesId: `demo-series-${index % 18}`,
        crossCityProgramId: `demo-city-network-${index % 12}`,
        company: `Demo ${event.industry} Works ${(index % 4) + 1}`,
        learningResource: `Demo ${event.industry} Learning Lab ${(index % 3) + 1}`,
        careerOpportunity: `Demo ${event.industry} Career Path ${(index % 4) + 1}`,
        relatedEventIds: [sameOrganizerId, ...crossCityIds].filter(
          (id) => id !== event.id,
        ),
      },
      organizer: `Demo ${cityLabel} Organizer ${String((index % 12) + 1).padStart(2, "0")}`,
    };
  });
}

function jitterFor(cityId: CityId, index: number): [number, number] {
  const longitude = (((index * 13 + cityId.length) % 9) - 4) * 0.00048;
  const latitude = (((index * 7 + cityId.length * 2) % 9) - 4) * 0.00036;
  return [longitude, latitude];
}

export function dateKeyInZone(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function addDaysToDateKey(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function atTimeInZone(dateKey: string, hour: number, timeZone: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day, hour);
  let instant = target;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(instant));
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((item) => item.type === type)?.value ?? 0);
    const represented = Date.UTC(
      part("year"),
      part("month") - 1,
      part("day"),
      part("hour"),
      part("minute"),
      part("second"),
    );
    instant += target - represented;
  }
  return new Date(instant);
}
