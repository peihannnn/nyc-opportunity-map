import { notFound, redirect } from "next/navigation";

import { isCurator } from "@/lib/auth/authorize";
import { mapSourceCandidate } from "@/lib/intelligence/map-to-entry";
import { getCandidateReview } from "@/lib/intelligence/queries";
import { getCurrentUser } from "@/lib/supabase/server";
import { BOROUGHS } from "@/lib/seed/types";
import {
  approveCandidateAction,
  closeListingAction,
  rejectCandidateAction,
} from "../actions";

export default async function CandidateReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!isCurator(user)) redirect("/admin/login");
  const { id } = await params;
  const review = await getCandidateReview(id);
  if (!review) notFound();
  const { candidate, snapshot, source } = review;
  const changes = candidate.fieldDiff as Record<
    string,
    { before?: unknown; after?: unknown }
  >;
  const materialFields = Array.isArray(candidate.normalizedData.materialFields)
    ? candidate.normalizedData.materialFields
    : [];
  const mapping =
    candidate.normalizedData.schemaVersion === 2
      ? mapSourceCandidate(candidate.normalizedData, {
          verifiedAt: snapshot.capturedAt,
        })
      : null;
  const canApprove =
    candidate.reviewStatus === "pending" &&
    (candidate.classification === "new" ||
      candidate.classification === "updated") &&
    candidate.validationErrors.length === 0 &&
    (candidate.normalizedData.schemaVersion === 1 ||
      (mapping !== null && (mapping.ok || mapping.needsBorough)));
  const needsBorough = mapping !== null && !mapping.ok && mapping.needsBorough;
  const canClose =
    candidate.reviewStatus === "pending" &&
    candidate.classification === "closed" &&
    candidate.normalizedData.schemaVersion === 2 &&
    candidate.normalizedData.sourceKind === "jobs-nyc";
  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">
        Curator evidence review
      </p>
      <h1 className="mt-2 text-3xl font-semibold text-slate-950">
        {candidate.classification} candidate
      </h1>
      <dl className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm sm:grid-cols-2">
        <Meta label="Source" value={source.name} />
        <Meta label="Official URL" value={source.canonicalUrl} />
        <Meta label="Captured" value={snapshot.capturedAt.toISOString()} />
        <Meta label="Review state" value={candidate.reviewStatus} />
      </dl>
      {candidate.normalizedData.schemaVersion === 2 ? (
        <section className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-semibold text-amber-950">
            Source facts and proposed public listing
          </h2>
          {mapping?.ok ? (
            <p className="mt-1 text-sm text-amber-900">
              These source facts map to the public listing below. Every
              populated field has source evidence; approving publishes it.
            </p>
          ) : (
            <div className="mt-1 text-sm text-amber-900">
              <p>This candidate cannot be published yet:</p>
              <ul className="mt-1 list-disc pl-5">
                {(mapping && !mapping.ok ? mapping.reasons : []).map(
                  (reason) => (
                    <li key={reason}>{reason}</li>
                  ),
                )}
              </ul>
            </div>
          )}
          {mapping?.ok ? (
            <pre className="mt-4 max-h-[28rem] overflow-auto whitespace-pre-wrap text-xs text-amber-950">
              {JSON.stringify(mapping.input.entry, null, 2)}
            </pre>
          ) : null}
          <h3 className="mt-4 text-sm font-semibold text-amber-950">
            Captured source facts
          </h3>
          <pre className="mt-2 max-h-[28rem] overflow-auto whitespace-pre-wrap text-xs text-amber-950">
            {JSON.stringify(candidate.normalizedData.fields, null, 2)}
          </pre>
        </section>
      ) : null}
      {candidate.validationErrors.length ? (
        <section className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5">
          <h2 className="font-semibold text-red-950">Validation problems</h2>
          <ul className="mt-2 list-disc pl-5 text-sm text-red-900">
            {candidate.validationErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="mt-8">
        <h2 className="text-xl font-semibold text-slate-950">Field changes</h2>
        {Object.keys(changes).length === 0 ? (
          <p className="mt-3 text-slate-600">No field changes.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-300">
                  <th className="p-3">Field</th>
                  <th className="p-3">Before</th>
                  <th className="p-3">After</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(changes).map(([field, change]) => (
                  <tr
                    key={field}
                    className="border-b border-slate-200 align-top"
                  >
                    <th className="p-3 font-medium text-slate-900">
                      {field}
                      {materialFields.includes(field) ? " · material" : ""}
                    </th>
                    <td className="p-3 text-slate-600">
                      {display(change.before)}
                    </td>
                    <td className="p-3 text-slate-900">
                      {display(change.after)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="mt-8">
        <h2 className="text-xl font-semibold text-slate-950">
          Source evidence
        </h2>
        <pre className="mt-4 max-h-[28rem] overflow-auto rounded-xl bg-slate-950 p-5 text-xs leading-6 text-slate-100">
          {JSON.stringify(candidate.evidence, null, 2)}
        </pre>
      </section>
      {candidate.reviewStatus === "pending" ? (
        <div className="mt-8 grid gap-4 border-t border-slate-200 pt-6 sm:grid-cols-2">
          {canClose ? (
            <form
              action={async () => {
                "use server";
                await closeListingAction(id);
              }}
              className="space-y-2"
            >
              <p className="text-sm text-slate-700">
                This posting expired or left the official source. Closing
                removes its public listing, if one was published.
              </p>
              <button className="min-h-11 w-full rounded-lg bg-slate-800 px-4 font-semibold text-white">
                Close public listing
              </button>
            </form>
          ) : (
            <form
              action={async (formData: FormData) => {
                "use server";
                await approveCandidateAction(id, formData);
              }}
              className="space-y-2"
            >
              {needsBorough ? (
                <div>
                  <label
                    htmlFor="borough"
                    className="block text-sm font-medium text-slate-900"
                  >
                    Borough (the source does not name one)
                  </label>
                  <select
                    id="borough"
                    name="borough"
                    required
                    defaultValue=""
                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3"
                  >
                    <option value="" disabled>
                      Choose after checking the address
                    </option>
                    {BOROUGHS.map((borough) => (
                      <option key={borough} value={borough}>
                        {borough}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-600">
                    The listing will record that you chose this.
                  </p>
                </div>
              ) : null}
              <button
                disabled={!canApprove}
                className="min-h-11 w-full rounded-lg bg-blue-700 px-4 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Approve and publish
              </button>
            </form>
          )}
          <form
            action={rejectCandidateAction.bind(null, id)}
            className="space-y-2"
          >
            <label
              htmlFor="note"
              className="block text-sm font-medium text-slate-900"
            >
              Rejection reason
            </label>
            <textarea
              id="note"
              name="note"
              required
              className="min-h-24 w-full rounded-lg border border-slate-300 p-3"
            />
            <button className="min-h-11 w-full rounded-lg border border-red-300 px-4 font-semibold text-red-800">
              Reject candidate
            </button>
          </form>
        </div>
      ) : null}
    </main>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 break-all text-slate-950">{value}</dd>
    </div>
  );
}
function display(value: unknown) {
  return value === null || value === undefined
    ? "Not confirmed"
    : Array.isArray(value)
      ? value.join(", ")
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
}
