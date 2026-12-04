import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Product story — NYC Opportunity Map",
  description:
    "The product strategy, trust model, technical architecture, and roadmap behind NYC Opportunity Map.",
};

const DECISIONS = [
  {
    title: "Trust before comprehensiveness",
    choice:
      "Every listing carries an original source and verification date. Entries can be hidden or retired without deleting their history.",
    tradeoff:
      "The directory grows more slowly, but visitors can judge the evidence behind each listing.",
  },
  {
    title: "No opportunity score",
    choice:
      "The map shows plain catalog counts with coverage context instead of ranking boroughs with a composite index.",
    tradeoff:
      "The product avoids a simple headline number in exchange for a more honest representation of incomplete coverage.",
  },
  {
    title: "Relevance without profiling",
    choice:
      "Search and filters live in the URL. Visitors do not create accounts or submit income, immigration status, race, or other sensitive attributes.",
    tradeoff:
      "Personalization is intentionally limited, while searches remain private, shareable, and reproducible.",
  },
  {
    title: "Geographic honesty",
    choice:
      "Only verified coordinates become map markers. Listings without coordinates remain visible in an accessible text list.",
    tradeoff:
      "The map may look less complete, but it never invents precision by placing listings at borough centroids.",
  },
] as const;

const DELIVERY_STAGES = [
  {
    label: "Capture",
    detail:
      "Official NYC Open Data is captured as immutable, hashed snapshots and compared with the previous capture to detect material changes.",
  },
  {
    label: "Map and validate",
    detail:
      "A deterministic mapper fills each field only from source text or a published rule; an optional LLM step may add eligibility details only when its quote appears word for word in the posting.",
  },
  {
    label: "Publish",
    detail:
      "A curator approves each listing; nothing publishes automatically. The public query layer excludes hidden, retired, and closed records.",
  },
  {
    label: "Maintain",
    detail:
      "Expired or withdrawn postings are closed by a curator, and a failure-tolerant weekly source sweep checks that official links still work.",
  },
] as const;

const MEASUREMENT = [
  {
    label: "Discovery",
    question: "Can visitors reach a relevant listing without knowing its name?",
    signals:
      "Search success, useful filter combinations, and zero-result recovery.",
  },
  {
    label: "Action",
    question: "Does the product help someone take a credible next step?",
    signals:
      "Listing-detail engagement and outbound visits to official application pages.",
  },
  {
    label: "Trust",
    question: "Is the directory honest about evidence, freshness, and gaps?",
    signals:
      "Source visibility, correction reports, stale-entry rate, and coverage health.",
  },
] as const;

export default function ProductStoryPage() {
  return (
    <main>
      <section className="border-b border-blue-100 bg-gradient-to-br from-slate-950 via-blue-950 to-blue-900 text-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-blue-200">
            Product and engineering case study
          </p>
          <h1 className="mt-4 max-w-4xl text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Designing opportunity discovery around trust, not ranking.
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-blue-100">
            NYC Opportunity Map lists entry-level and student jobs with NYC
            government agencies for young adults starting their careers. It
            turns the city&rsquo;s official job data into reviewed listings
            while making evidence, freshness, and gaps visible.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/directory"
              className="inline-flex min-h-12 items-center justify-center rounded-lg bg-white px-5 py-3 font-semibold text-blue-950 transition hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-950"
            >
              Experience the directory
            </Link>
            <a
              href="https://github.com/peihannnn/nyc-opportunity-map"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-blue-300/60 px-5 py-3 font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-950"
            >
              Review the source code
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.75fr_1.25fr] lg:px-8">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">
              Product brief
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              The problem is not a lack of links.
            </h2>
          </div>
          <div className="space-y-6 text-lg leading-8 text-slate-700">
            <p>
              Opportunity information is distributed across government pages,
              nonprofits, libraries, campuses, and program providers. People
              must already know which organizations to search, and program
              details can change between application cycles.
            </p>
            <p>
              The core user job is:{" "}
              <strong>
                help me find a real job I can apply to now, and show me the
                official evidence, without asking me to disclose sensitive
                personal information.
              </strong>
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              <BriefCard
                label="Primary users"
                value="College students, recent graduates, and early-career New Yorkers"
              />
              <BriefCard
                label="Core action"
                value="Find, verify, and visit an official job posting"
              />
              <BriefCard
                label="Key constraint"
                value="Incomplete, uneven, and time-sensitive public data"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">
            Decisions and tradeoffs
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Product principles expressed in the system.
          </h2>
          <p className="mt-3 leading-7 text-slate-600">
            These are not presentation-layer claims. Each decision maps to a
            data rule, query constraint, or interaction in the implementation.
          </p>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {DECISIONS.map((decision) => (
            <article
              key={decision.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h3 className="text-xl font-semibold text-slate-950">
                {decision.title}
              </h3>
              <p className="mt-3 leading-7 text-slate-700">{decision.choice}</p>
              <p className="mt-4 border-l-2 border-amber-400 pl-4 text-sm leading-6 text-slate-600">
                <strong className="text-slate-800">Tradeoff:</strong>{" "}
                {decision.tradeoff}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-slate-950 text-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-300">
                Architecture at a glance
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight">
                One data model, two public views, two trust boundaries.
              </h2>
              <p className="mt-4 leading-7 text-slate-300">
                Public exploration stays read-only. Curator mutations pass
                through authenticated server actions and validation before the
                database accepts them.
              </p>
            </div>
            <div className="space-y-4">
              <ArchitectureLane
                audience="Explorer path"
                items={[
                  "URL search and filters",
                  "Protected query layer",
                  "Directory · Map",
                ]}
              />
              <ArchitectureLane
                audience="Curator path"
                items={[
                  "Supabase authentication",
                  "Shared validation",
                  "Create · Edit · Retire",
                ]}
              />
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-5">
                <p className="font-semibold text-emerald-200">
                  Data foundation
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  PostgreSQL with row-level security, Drizzle ORM, atomic seed
                  operations, source records, and explicit hidden/retired
                  lifecycle states.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">
              Operating model
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              Freshness is a workflow, not a timestamp in the footer.
            </h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {DELIVERY_STAGES.map((stage) => (
              <article key={stage.label} className="rounded-xl bg-slate-50 p-5">
                <h3 className="font-semibold text-blue-800">{stage.label}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-700">
                  {stage.detail}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">
              Measurement plan
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              Measure usefulness without building a surveillance product.
            </h2>
            <p className="mt-4 leading-7 text-slate-600">
              These are proposed product signals, not claims about current user
              behavior. Any future analytics should be aggregate,
              privacy-preserving, and free of advertising trackers.
            </p>
          </div>
          <div className="grid gap-4">
            {MEASUREMENT.map((item) => (
              <article
                key={item.label}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="grid gap-2 sm:grid-cols-[0.3fr_0.7fr]">
                  <h3 className="font-semibold text-blue-800">{item.label}</h3>
                  <div>
                    <p className="font-medium text-slate-900">
                      {item.question}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      Candidate signals: {item.signals}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-blue-200 bg-blue-50">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-center lg:px-8">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">
              Current direction
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              Build depth before adding breadth.
            </h2>
            <p className="mt-3 max-w-3xl leading-7 text-slate-700">
              The next milestones are a measured extraction result on
              hand-labeled postings, a public deployment, a genuinely free
              training source, and automated accessibility and performance
              gates.
            </p>
          </div>
          <Link
            href="/data-sources"
            className="inline-flex min-h-12 items-center justify-center rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Review data methodology
          </Link>
        </div>
      </section>
    </main>
  );
}

function BriefCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm font-semibold text-blue-800">{label}</p>
      <p className="mt-2 text-sm leading-6 text-slate-700">{value}</p>
    </div>
  );
}

function ArchitectureLane({
  audience,
  items,
}: {
  audience: string;
  items: readonly string[];
}) {
  return (
    <div className="rounded-xl border border-blue-400/30 bg-blue-400/10 p-5">
      <p className="font-semibold text-blue-200">{audience}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        {items.map((item) => (
          <li
            key={item}
            className="rounded-lg border border-white/10 bg-slate-950/40 p-3 text-sm leading-5 text-slate-200"
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
