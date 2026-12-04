import { createHash } from "node:crypto";
import type { SourceCandidateV2 } from "../contracts";
import { sourceText, type OpenDataRequest } from "./open-data";

export const SBS_COURSES_ID = "fgq8-am2v";
export const SBS_COURSES_URL = `https://data.cityofnewyork.us/resource/${SBS_COURSES_ID}.json`;
export const sbsCoursesRequest: OpenDataRequest = {
  // This allowlist deliberately excludes contact_firstname, contact_lastname and fax.
  select: [
    "organization_name",
    "course_name",
    "coursedescription",
    "keywords",
    "cost_total",
    "cost_includes",
    "duration",
    "duration_unit",
    "numhours",
    "prerequisites",
    "delivery_method",
    "schedule",
    "financial_aid_services",
    "is_sbs",
    "is_hra",
    "borough",
    "neighborhood",
    "address1",
    "zip_code",
    "website",
    "phone1",
  ],
  order: "organization_name,course_name,address1",
};

export function stableCourseKey(row: Record<string, unknown>): string {
  const parts = ["organization_name", "course_name", "address1"].map((field) =>
    (sourceText(row, field) ?? "")
      .normalize("NFKC")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase(),
  );
  if (!parts[0] || !parts[1])
    throw new Error("SBS row is missing organization or course name.");
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

export function parseCourseCost(value: unknown): number | "Not confirmed" {
  if (typeof value !== "string") return "Not confirmed";
  const cleaned = value.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return "Not confirmed";
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : "Not confirmed";
}

export function stripPrerequisitesHtml(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_match, decimal: string) =>
      String.fromCodePoint(Number(decimal)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(
      /&(?:amp|lt|gt|quot|nbsp);/g,
      (entity) =>
        ({
          "&amp;": "&",
          "&lt;": "<",
          "&gt;": ">",
          "&quot;": '"',
          "&nbsp;": " ",
        })[entity] ?? entity,
    )
    .replace(/\s+/g, " ")
    .trim();
  return text || null;
}

export function normalizeSbsCourseRow(
  row: Record<string, unknown>,
): SourceCandidateV2 {
  const fields = {
    organization: sourceText(row, "organization_name"),
    course_name: sourceText(row, "course_name"),
    description: sourceText(row, "coursedescription"),
    keywords: sourceText(row, "keywords"),
    cost: parseCourseCost(row.cost_total),
    cost_includes: sourceText(row, "cost_includes"),
    duration: sourceText(row, "duration"),
    duration_unit: sourceText(row, "duration_unit"),
    numhours: sourceText(row, "numhours"),
    prerequisites: stripPrerequisitesHtml(row.prerequisites),
    delivery_method: sourceText(row, "delivery_method"),
    schedule: sourceText(row, "schedule"),
    financial_aid_text: sourceText(row, "financial_aid_services"),
    is_sbs: sourceText(row, "is_sbs"),
    is_hra: sourceText(row, "is_hra"),
    borough: sourceText(row, "borough"),
    neighborhood: sourceText(row, "neighborhood"),
    address: sourceText(row, "address1"),
    zip_code: sourceText(row, "zip_code"),
    website: sourceText(row, "website"),
    phone: sourceText(row, "phone1"),
  };
  return {
    schemaVersion: 2,
    sourceKind: "sbs-courses",
    sourceKey: stableCourseKey(row),
    fields,
  };
}
