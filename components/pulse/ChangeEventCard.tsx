import Link from "next/link";
import type { PublicPulseEvent } from "@/lib/intelligence/queries";
import { EvidenceLine, SignalBadge, UnknownValue } from "./primitives";

const labels: Record<PublicPulseEvent["eventType"], string> = {
  newly_verified: "Newly verified",
  applications_opened: "Applications opened",
  deadline_changed: "Deadline changed",
  closing_soon: "Closing soon",
};

export function ChangeEventCard({ event }: { event: PublicPulseEvent }) {
  const tone =
    event.eventType === "closing_soon"
      ? "coral"
      : event.eventType === "deadline_changed"
        ? "amber"
        : "cyan";
  return (
    <article className="group flex h-full flex-col rounded-[var(--radius-card)] border border-slate-200 bg-white p-5 shadow-[var(--shadow-card)] transition motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-[var(--shadow-lift)]">
      <div>
        <SignalBadge tone={tone}>{labels[event.eventType]}</SignalBadge>
      </div>
      <h3 className="mt-4 text-lg font-semibold leading-snug text-slate-950">
        <Link
          href={`/directory/${event.entryId}`}
          className="rounded-sm hover:text-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          {event.programName}
        </Link>
      </h3>
      <p className="mt-1 text-sm text-slate-600">{event.organizationName}</p>
      <p className="mt-4 flex-1 leading-7 text-slate-700">
        {event.publicSummary}
      </p>
      <dl className="mt-4 grid gap-2 border-t border-slate-100 pt-4 text-sm">
        <div>
          <dt className="inline font-medium text-slate-600">Status: </dt>
          <dd className="inline">
            <UnknownValue value={event.applicationStatus} />
          </dd>
        </div>
        <div>
          <dt className="inline font-medium text-slate-600">Pay or cost: </dt>
          <dd className="inline">
            <UnknownValue value={event.compensation} />
          </dd>
        </div>
        <div>
          <dt className="inline font-medium text-slate-600">Format: </dt>
          <dd className="inline">
            <UnknownValue value={event.deliveryFormat} />
          </dd>
        </div>
      </dl>
      <div className="mt-5">
        <EvidenceLine date={event.evidenceDate} source={event.sourceName} />
      </div>
    </article>
  );
}
