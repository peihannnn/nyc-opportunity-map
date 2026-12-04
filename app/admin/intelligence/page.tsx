import Link from "next/link";
import { redirect } from "next/navigation";

import { isCurator } from "@/lib/auth/authorize";
import { getCandidateQueue } from "@/lib/intelligence/queries";
import { getCurrentUser } from "@/lib/supabase/server";

export default async function IntelligenceQueuePage() {
  const user = await getCurrentUser();
  if (!isCurator(user)) redirect("/admin/login");
  const candidates = await getCandidateQueue();
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">
        Intelligence operations
      </p>
      <h1 className="mt-2 text-3xl font-semibold text-slate-950">
        Candidate review queue
      </h1>
      <p className="mt-2 max-w-2xl text-slate-600">
        Every proposal remains private until a curator inspects its source
        evidence and approves publication.
      </p>
      <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {candidates.length === 0 ? (
          <p className="p-8 text-slate-600">
            No captured candidates are waiting for review.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {candidates.map((item) => {
              const data = item.normalizedData as {
                entry?: { program_name?: string };
                fields?: { business_title?: string; course_name?: string };
              };
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-5"
                >
                  <div>
                    <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wide">
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-800">
                        {item.classification}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                        {item.reviewStatus}
                      </span>
                    </div>
                    <p className="mt-2 font-semibold text-slate-950">
                      {data.entry?.program_name ??
                        data.fields?.business_title ??
                        data.fields?.course_name ??
                        "Invalid candidate"}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {item.sourceName} · captured{" "}
                      {item.capturedAt.toLocaleDateString("en-US")}
                    </p>
                  </div>
                  <Link
                    className="inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    href={`/admin/intelligence/${item.id}`}
                  >
                    Inspect evidence
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
