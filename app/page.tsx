import type { Metadata } from "next";
import Link from "next/link";

import { OpportunityPulse } from "@/components/pulse/OpportunityPulse";
import { getPublicPulseEvents } from "@/lib/intelligence/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "NYC Opportunity Map — Verified entry-level NYC government jobs",
  description:
    "Entry-level and student jobs with NYC government agencies, from the city's official open data, each reviewed before it is published.",
};

export default async function Home() {
  const pulse = await getPublicPulseEvents();
  return (
    <main>
      <section className="relative overflow-hidden border-b border-slate-800 bg-[var(--ink-950)] text-white">
        <div
          aria-hidden="true"
          className="city-grid absolute inset-0 opacity-30"
        />
        <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:px-8">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-300">
              NYC Opportunity Intelligence
            </p>
            <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-[-0.035em] sm:text-6xl">
              Know what is open. See what changed. Take the next step.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
              Entry-level and student jobs with NYC government agencies, from
              the city&rsquo;s official open data and reviewed by a person
              before publishing&mdash;without an account or sensitive profile.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/directory?cost=Paid"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-teal-300 px-5 font-semibold text-slate-950 hover:bg-teal-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Browse open jobs
              </Link>
              <Link
                href="/data-sources"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-500 bg-slate-900/70 px-5 font-semibold text-white hover:border-teal-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                How listings are verified
              </Link>
            </div>
          </div>
          <div className="rounded-[var(--radius-card)] border border-slate-700 bg-slate-900/80 p-6 shadow-2xl backdrop-blur">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-teal-300">
              Source → signal → action
            </p>
            <ol className="mt-5 space-y-5">
              <IntelligenceStep
                number="01"
                title="Official evidence"
                text="Every public claim begins with a captured provider source."
              />
              <IntelligenceStep
                number="02"
                title="Human-reviewed change"
                text="A curator inspects what changed before anything is published."
              />
              <IntelligenceStep
                number="03"
                title="Direct next step"
                text="Act through the provider’s official application or enrollment path."
              />
            </ol>
          </div>
        </div>
      </section>
      <OpportunityPulse events={pulse} />
      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="signal-kicker">Decision-ready listings</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              The facts you need before you apply.
            </h2>
            <p className="mt-4 leading-7 text-slate-600">
              Status, deadline, schedule, format, pay or stipend, and the
              official next step stay visible. When a provider has not confirmed
              a fact, we say so.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <PathCard
              title="Search the directory"
              text="Compare actionable details without creating an account."
              href="/directory"
            />
            <PathCard
              title="Explore verified locations"
              text="Use the map or its complete accessible list alternative."
              href="/map"
            />
            <PathCard
              title="Check our evidence"
              text="Understand selection, freshness, and coverage limitations."
              href="/data-sources"
            />
            <PathCard
              title="See the product method"
              text="Review decisions, tradeoffs, and responsible measurement."
              href="/product"
            />
          </div>
        </div>
      </section>
    </main>
  );
}

function IntelligenceStep({
  number,
  title,
  text,
}: {
  number: string;
  title: string;
  text: string;
}) {
  return (
    <li className="grid grid-cols-[2.5rem_1fr] gap-3">
      <span className="font-mono text-sm text-slate-500">{number}</span>
      <div>
        <p className="font-semibold text-white">{title}</p>
        <p className="mt-1 text-sm leading-6 text-slate-400">{text}</p>
      </div>
    </li>
  );
}

function PathCard({
  title,
  text,
  href,
}: {
  title: string;
  text: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-[var(--radius-card)] border border-slate-200 bg-white p-5 shadow-[var(--shadow-card)] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-[var(--shadow-lift)]"
    >
      <span className="font-semibold text-slate-950 group-hover:text-blue-800">
        {title}
      </span>
      <span className="mt-2 block text-sm leading-6 text-slate-600">
        {text}
      </span>
      <span
        className="mt-4 block font-semibold text-blue-700"
        aria-hidden="true"
      >
        Open →
      </span>
    </Link>
  );
}
