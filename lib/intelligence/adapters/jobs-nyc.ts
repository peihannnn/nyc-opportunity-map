import type { SourceCandidateV2 } from "../contracts";
import { sourceText, type OpenDataRequest } from "./open-data";

export const JOBS_NYC_ID = "kpav-sd4t";
export const JOBS_NYC_URL = `https://data.cityofnewyork.us/resource/${JOBS_NYC_ID}.json`;
export const jobsNycRequest: OpenDataRequest = {
  select: [
    "job_id",
    "posting_type",
    "agency",
    "business_title",
    "career_level",
    "salary_range_from",
    "salary_range_to",
    "salary_frequency",
    "full_time_part_time_indicator",
    "work_location",
    "residency_requirement",
    "posting_date",
    "post_until",
    "to_apply",
    "hours_shift",
    "job_description",
    "minimum_qual_requirements",
    "preferred_skills",
    "additional_information",
  ],
  where:
    "posting_type='External' AND career_level in ('Student','Entry-Level')",
  order: "job_id,posting_date",
};

const months: Record<string, number> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
};

export function parseJobsDeadline(value: unknown): string | "Not confirmed" {
  if (typeof value !== "string") return "Not confirmed";
  const match = /^(\d{2})-([A-Z]{3})-(\d{4})$/.exec(value.trim().toUpperCase());
  if (!match) return "Not confirmed";
  const month = months[match[2]];
  if (!month) return "Not confirmed";
  const year = Number(match[3]);
  const day = Number(match[1]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return "Not confirmed";
  return `${match[3]}-${String(month).padStart(2, "0")}-${match[1]}`;
}

export function normalizeJobsNycRow(
  row: Record<string, unknown>,
): SourceCandidateV2 {
  if (
    row.posting_type !== "External" ||
    !["Student", "Entry-Level"].includes(String(row.career_level))
  ) {
    throw new Error(
      "Jobs NYC row is not an external Student or Entry-Level posting.",
    );
  }
  const jobId = sourceText(row, "job_id");
  if (!jobId) throw new Error("Jobs NYC row is missing job_id.");
  const fields = {
    job_id: jobId,
    agency: sourceText(row, "agency"),
    business_title: sourceText(row, "business_title"),
    career_level: sourceText(row, "career_level"),
    pay: {
      from: numericText(row.salary_range_from),
      to: numericText(row.salary_range_to),
      frequency: sourceText(row, "salary_frequency"),
    },
    employment_type: sourceText(row, "full_time_part_time_indicator"),
    work_location: sourceText(row, "work_location"),
    residency_text: sourceText(row, "residency_requirement"),
    posting_date: sourceText(row, "posting_date"),
    post_until: parseJobsDeadline(row.post_until),
    to_apply: sourceText(row, "to_apply"),
    hours_shift: sourceText(row, "hours_shift"),
    job_description: sourceText(row, "job_description"),
    minimum_qual_requirements: sourceText(row, "minimum_qual_requirements"),
    preferred_skills: sourceText(row, "preferred_skills"),
    additional_information: sourceText(row, "additional_information"),
  };
  return { schemaVersion: 2, sourceKind: "jobs-nyc", sourceKey: jobId, fields };
}

function numericText(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d+(?:\.\d+)?$/.test(value.trim()))
    return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
