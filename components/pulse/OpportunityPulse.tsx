import Link from "next/link";
import type { PublicPulseEvent } from "@/lib/intelligence/queries";
import { ChangeEventCard } from "./ChangeEventCard";

export function OpportunityPulse({ events }: { events: PublicPulseEvent[] }) {
  return (
    <section
      aria-labelledby="opportunity-pulse"
      className="border-y border-slate-200 bg-[var(--paper-50)]"
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="signal-kicker">Opportunity Pulse</p>
            <h2
              id="opportunity-pulse"
              className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl"
            >
              What changed across NYC
            </h2>
            <p className="mt-3 leading-7 text-slate-600">
              Only curator-approved changes from official sources appear here.
            </p>
          </div>
          <Link
            href="/directory"
            className="inline-flex min-h-11 items-center rounded-lg border border-blue-200 bg-white px-4 font-semibold text-blue-800 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            View every opportunity
          </Link>
        </div>
        {events.length === 0 ? (
          <PulseEmpty />
        ) : (
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <ChangeEventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function PulseEmpty() {
  return (
    <div className="mt-8 rounded-[var(--radius-card)] border border-slate-200 bg-white p-8 shadow-[var(--shadow-card)]">
      <p className="font-semibold text-slate-950">
        No recent verified changes yet.
      </p>
      <p className="mt-2 max-w-2xl leading-7 text-slate-600">
        The Pulse stays quiet until a curator approves source evidence. Browse
        the directory for currently published listings.
      </p>
    </div>
  );
}
export function PulseLoading() {
  return (
    <div
      role="status"
      aria-label="Loading Opportunity Pulse"
      className="grid gap-5 md:grid-cols-3"
    >
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="h-64 animate-pulse rounded-[var(--radius-card)] border border-slate-200 bg-slate-100 motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}
export function PulseError() {
  return (
    <div
      role="alert"
      className="rounded-[var(--radius-card)] border border-red-200 bg-red-50 p-6"
    >
      <p className="font-semibold text-red-950">The Pulse could not load.</p>
      <p className="mt-2 text-red-900">
        The directory remains available while this signal is restored.
      </p>
    </div>
  );
}
