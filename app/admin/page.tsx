import { redirect } from "next/navigation";

import { isCurator } from "@/lib/auth/authorize";
import { getCurrentUser } from "@/lib/supabase/server";

import { signOut } from "./actions";

/**
 * Minimal curator dashboard placeholder.
 *
 * Reachable only by an authenticated curator. The middleware already enforces
 * this for `/admin/**`; the server-side check here is defense in depth, so the
 * page never renders curator content for a missing session or a non-curator
 * (for example if the matcher is ever misconfigured).
 *
 * CRUD, verification queues, and health-check views are intentionally NOT built
 * here — those belong to later tasks (17, 18).
 */
export default async function AdminDashboardPage() {
  const user = await getCurrentUser();

  if (!isCurator(user)) {
    redirect("/admin/login");
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Curator dashboard
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Coming soon. Entry management, the verification queue, and
            health-check review will appear here.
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
    </main>
  );
}
