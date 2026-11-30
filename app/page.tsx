import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Opportunity Map — Find your next step in NYC",
  description:
    "Explore credible learning, career, mentorship, community, and financial-aid opportunities across New York City.",
};

export default function Home() {
  return (
    <main>
      <section className="overflow-hidden border-b border-blue-100 bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-800 text-white">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:px-8">
          <div>
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-blue-200">
              Opportunities across New York City
            </p>
            <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              A clearer path to your next opportunity.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-blue-100">
              Find credible programs for learning, paid experience, mentorship,
              community support, and financial aid—without creating an account
              or sharing sensitive information.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/directory"
                className="inline-flex min-h-12 items-center justify-center rounded-lg bg-white px-5 py-3 font-semibold text-blue-950 shadow-sm transition hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-900"
              >
                Browse all opportunities
              </Link>
              <Link
                href="/map"
                className="inline-flex min-h-12 items-center justify-center rounded-lg border border-blue-300/60 bg-blue-900/30 px-5 py-3 font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-900"
              >
                Explore the map
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
            <div className="absolute -left-8 -top-8 size-36 rounded-full bg-cyan-400/20 blur-2xl" />
            <div className="absolute -bottom-8 -right-8 size-40 rounded-full bg-violet-400/20 blur-2xl" />
            <div className="relative grid gap-3 rounded-2xl border border-white/20 bg-white/10 p-4 shadow-2xl backdrop-blur">
              <PreviewCard
                eyebrow="Career readiness"
                title="Paid summer work experience"
                detail="Citywide · High school & college"
              />
              <PreviewCard
                eyebrow="Learning"
                title="Earn college credit while in school"
                detail="Free · High school"
              />
              <PreviewCard
                eyebrow="Mentorship"
                title="One-to-one college coaching"
                detail="Queens · Free"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[0.7fr_1.3fr] lg:items-start">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">
                Browse your way
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Start with what you need.
              </h2>
              <p className="mt-3 leading-7 text-slate-600">
                These links open the directory with a filter already applied.
                You can add, combine, or remove filters at any time.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <BrowseLink
                href="/directory?category=Learning+Programs"
                title="Learning programs"
                description="Courses, college preparation, and skill building"
              />
              <BrowseLink
                href="/directory?category=Career-Readiness+Programs"
                title="Career readiness"
                description="Training, work experience, and job preparation"
              />
              <BrowseLink
                href="/directory?category=Mentorship+and+Networking"
                title="Mentorship"
                description="Coaching, guidance, and professional connections"
              />
              <BrowseLink
                href="/directory?category=Community+Organizations"
                title="Community support"
                description="Local organizations and practical resources"
              />
              <BrowseLink
                href="/directory?category=Scholarships+and+Financial+Aid"
                title="Financial aid"
                description="Scholarships and support for education costs"
              />
              <BrowseLink
                href="/directory?cost=Free"
                title="Free opportunities"
                description="Programs currently classified as free to join"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">
            Start where you are
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Three ways to explore
          </h2>
          <p className="mt-3 text-slate-600">
            Search directly, see what is mapped near you, or compare the mix of
            programs currently cataloged across boroughs.
          </p>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          <PathCard
            number="01"
            title="Find a program"
            description="Search by keyword and filter by borough, category, life stage, and cost."
            href="/directory"
            cta="Search the directory"
          />
          <PathCard
            number="02"
            title="Explore by place"
            description="View verified program locations and a text alternative for opportunities without coordinates."
            href="/map"
            cta="Open the map"
          />
          <PathCard
            number="03"
            title="Understand coverage"
            description="Compare simple program counts by borough and category, with context and clear limitations."
            href="/comparison"
            cta="Compare boroughs"
          />
        </div>
      </section>

      <section className="border-y border-amber-200 bg-amber-50">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[0.75fr_1.25fr] lg:items-center lg:px-8">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-amber-800">
              Built for trust
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Know where the information came from.
            </h2>
          </div>
          <div>
            <p className="leading-7 text-slate-700">
              Every listing includes its original source and verification date.
              Counts describe what is currently in this directory—not the true
              number of opportunities, a borough ranking, or an eligibility
              decision about you.
            </p>
            <Link
              href="/data-sources"
              className="mt-4 inline-flex min-h-11 items-center font-semibold text-blue-800 underline decoration-blue-300 underline-offset-4 hover:text-blue-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Read our methods and limitations
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function PreviewCard({
  eyebrow,
  title,
  detail,
}: {
  eyebrow: string;
  title: string;
  detail: string;
}) {
  return (
    <div className="rounded-xl bg-white p-4 text-slate-950 shadow-lg">
      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
        {eyebrow}
      </p>
      <p className="mt-1 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-slate-600">{detail}</p>
    </div>
  );
}

function PathCard({
  number,
  title,
  description,
  href,
  cta,
}: {
  number: string;
  title: string;
  description: string;
  href: string;
  cta: string;
}) {
  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <p className="font-mono text-sm font-semibold text-blue-700">{number}</p>
      <h3 className="mt-4 text-xl font-semibold text-slate-950">{title}</h3>
      <p className="mt-2 flex-1 leading-7 text-slate-600">{description}</p>
      <Link
        href={href}
        className="mt-6 inline-flex min-h-11 items-center font-semibold text-blue-700 hover:text-blue-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        {cta}
      </Link>
    </article>
  );
}

function BrowseLink({
  href,
  title,
  description,
}: {
  href: string;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-xl border border-slate-200 bg-slate-50 p-4 transition hover:border-blue-300 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
    >
      <span className="font-semibold text-slate-950 group-hover:text-blue-950">
        {title}
      </span>
      <span className="mt-1 block text-sm leading-6 text-slate-600">
        {description}
      </span>
    </Link>
  );
}
