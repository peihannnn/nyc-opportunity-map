import type { CityConfiguration } from "./types";

export const CITY_CONFIGURATIONS: readonly CityConfiguration[] = [
  {
    id: "nyc",
    name: "New York City",
    region: "New York",
    center: [-74.006, 40.7128],
    cityZoom: 12.7,
    timeZone: "America/New_York",
    livingCityModule: "/visual-demo/living-nyc",
  },
  {
    id: "san-francisco",
    name: "San Francisco",
    region: "California",
    center: [-122.4194, 37.7749],
    cityZoom: 12.7,
    timeZone: "America/Los_Angeles",
  },
  {
    id: "las-vegas",
    name: "Las Vegas",
    region: "Nevada",
    center: [-115.1398, 36.1699],
    cityZoom: 12.1,
    timeZone: "America/Los_Angeles",
  },
] as const;

export const CITY_BY_ID = Object.fromEntries(
  CITY_CONFIGURATIONS.map((city) => [city.id, city]),
) as Record<(typeof CITY_CONFIGURATIONS)[number]["id"], CityConfiguration>;
