import type { Entry } from "@/lib/db/schema";

export const NOT_CONFIRMED = "Not confirmed";

export function formatDeadline(
  entry: Pick<Entry, "deadlineType" | "applicationDeadline">,
): string {
  if (entry.deadlineType === "Rolling") return "Rolling";
  if (entry.deadlineType !== "Fixed date" || !entry.applicationDeadline) {
    return NOT_CONFIRMED;
  }

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(entry.applicationDeadline);
}

export function applicationStatusClass(status: string): string {
  if (status === "Open" || status === "Rolling") {
    return "border-emerald-200 bg-emerald-50 text-emerald-900";
  }
  if (status === "Upcoming") {
    return "border-blue-200 bg-blue-50 text-blue-900";
  }
  if (status === "Closed") {
    return "border-slate-300 bg-slate-100 text-slate-800";
  }
  return "border-amber-200 bg-amber-50 text-amber-900";
}
