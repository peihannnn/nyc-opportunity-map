import Link from "next/link";
import { redirect } from "next/navigation";

import { getHealthOverview } from "@/lib/admin/server-queries";
import { isCurator } from "@/lib/auth/authorize";
import { getCurrentUser } from "@/lib/supabase/server";

import { signOut } from "./actions";

export default async function AdminDashboardPage() {
  const user = await getCurrentUser();

  if (!isCurator(user)) {
    redirect("/admin/login");
  }

  const health = await getHealthOverview();

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-blue-700">Operations</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-gray-900">
            Curator dashboard
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Monitor data quality and keep opportunity sources trustworthy.
          </p>
          {user?.email ? (
            <p className="mt-4 text-xs text-gray-500">
              Signed in as {user.email}
            </p>
          ) : null}
        </div>

        <form action={signOut}>
          <button
            type="submit"
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-900 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2"
          >
            Sign out
          </button>
        </form>
      </div>

      <section aria-labelledby="source-health" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="source-health"
              className="text-xl font-semibold text-slate-950"
            >
              Source health
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Automated weekly checks flag changes without hiding entries on a
              single uncertain response.
            </p>
          </div>
          <Link
            href="/admin/intelligence"
            className="inline-flex min-h-11 items-center rounded-md border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-800 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Review intelligence
          </Link>
          <Link
            href="/admin/entries/new"
            className="inline-flex min-h-11 items-center rounded-md bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Add opportunity
          </Link>
        </div>

        <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Active entries" value={health.total} />
          <Metric label="Healthy" value={health.healthy} tone="good" />
          <Metric
            label="Needs review"
            value={health.needsReview}
            tone="warning"
          />
          <Metric label="Not yet checked" value={health.neverChecked} />
        </dl>

        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="font-semibold text-slate-950">Review queue</h3>
          </div>
          {health.entries.length === 0 ? (
            <p className="px-5 py-8 text-sm text-slate-600">
              No source issues need review.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {health.entries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                >
                  <div>
                    <p className="font-medium text-slate-950">
                      {entry.programName}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {entry.sourceOrgName} · {healthLabel(entry.status)}
                      {entry.code ? ` (${entry.code})` : ""}
                    </p>
                  </div>
                  <Link
                    href={`/admin/entries/${entry.id}`}
                    className="rounded-md px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    Review entry
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}

function Metric({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number;
  tone?: "neutral" | "good" | "warning";
}) {
  const valueClass =
    tone === "good"
      ? "text-emerald-700"
      : tone === "warning"
        ? "text-amber-700"
        : "text-slate-950";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <dt className="text-sm font-medium text-slate-600">{label}</dt>
      <dd className={`mt-2 text-3xl font-semibold ${valueClass}`}>{value}</dd>
    </div>
  );
}

function healthLabel(status: string | null): string {
  const labels: Record<string, string> = {
    confirmed_broken: "confirmed broken link",
    indeterminate_blocked: "source blocked the check",
    indeterminate_rate_limited: "source rate limited the check",
    transient_failure: "temporary connection failure",
    transient_server_error: "source server error",
  };
  return status ? (labels[status] ?? status) : "not checked";
}
