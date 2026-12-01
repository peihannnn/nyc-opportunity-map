import type { AtlasEvent, CityId, DailyActivity, Industry } from "./types";

export function dateKeyInZone(value: Date | string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(typeof value === "string" ? new Date(value) : value);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addDaysToDateKey(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function buildDailyActivity(
  events: AtlasEvent[],
  startDateKey: string,
  days: number,
  timeZone?: string,
): DailyActivity[] {
  const counts = new Map<string, number>();
  for (const event of events) {
    const eventDate = dateKeyInZone(event.startsAt, timeZone ?? event.timeZone);
    counts.set(eventDate, (counts.get(eventDate) ?? 0) + 1);
  }
  return Array.from({ length: days }, (_, index) => {
    const dateKey = addDaysToDateKey(startDateKey, index);
    return { dateKey, eventCount: counts.get(dateKey) ?? 0 };
  });
}

export function filterEventsForPulse(
  events: AtlasEvent[],
  options: {
    now: Date;
    windowDays: number;
    cityId: CityId | null;
    industry: Industry | "All industries";
    timeZone?: string;
  },
) {
  return events.filter((event) => {
    const start = new Date(event.startsAt).getTime();
    const timeZone = options.timeZone ?? event.timeZone;
    const eventDay = dateKeyInZone(event.startsAt, timeZone);
    const today = dateKeyInZone(options.now, timeZone);
    const dayOffset =
      (Date.parse(`${eventDay}T12:00:00.000Z`) -
        Date.parse(`${today}T12:00:00.000Z`)) /
      86_400_000;
    return (
      start >= options.now.getTime() &&
      dayOffset >= 0 &&
      dayOffset < options.windowDays &&
      (!options.cityId || event.cityId === options.cityId) &&
      (options.industry === "All industries" ||
        event.industry === options.industry)
    );
  });
}

export function filterEventsForDate(
  events: AtlasEvent[],
  dateKey: string,
  timeZone?: string,
) {
  return events.filter(
    (event) =>
      dateKeyInZone(event.startsAt, timeZone ?? event.timeZone) === dateKey,
  );
}

export function getUniqueOrganizerCount(events: AtlasEvent[]) {
  return new Set(events.map((event) => event.organizer)).size;
}

export function getIndustryDistribution(events: AtlasEvent[]) {
  const distribution = new Map<Industry, number>();
  for (const event of events) {
    distribution.set(
      event.industry,
      (distribution.get(event.industry) ?? 0) + 1,
    );
  }
  return distribution;
}
