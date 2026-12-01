import { notFound } from "next/navigation";
import { OpportunityPulse } from "@/components/pulse/OpportunityPulse";
import { DemoDataBanner } from "@/components/pulse/primitives";
import type { PublicPulseEvent } from "@/lib/intelligence/queries";

export default function VisualPulseDemoPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="min-h-screen bg-[var(--paper-50)]">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <DemoDataBanner />
      </div>
      <OpportunityPulse events={demoEvents} />
    </main>
  );
}

const demoEvents: PublicPulseEvent[] = [
  demo("new", "newly_verified", "Synthetic paid work was newly verified."),
  demo("open", "applications_opened", "Synthetic applications are now open."),
  demo("deadline", "deadline_changed", "A synthetic deadline changed."),
  demo("closing", "closing_soon", "A synthetic deadline is within 14 days."),
];
function demo(
  id: string,
  eventType: PublicPulseEvent["eventType"],
  summary: string,
): PublicPulseEvent {
  return {
    id,
    entryId: id,
    eventType,
    publicSummary: summary,
    changedFields: {},
    evidenceDate: new Date("2030-01-10T00:00:00Z"),
    sourceName: "Synthetic official source",
    approvedAt: new Date("2030-01-10T00:00:00Z"),
    programName: "Synthetic NYC Opportunity",
    organizationName: "Synthetic City Agency",
    applicationStatus: "Open",
    deadline: new Date("2030-03-15T00:00:00Z"),
    compensation: "Paid — synthetic amount not published",
    deliveryFormat: "Hybrid",
  };
}
