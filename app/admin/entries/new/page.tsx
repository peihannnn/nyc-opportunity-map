import { redirect } from "next/navigation";

import { EntryForm } from "@/components/admin/EntryForm";
import { isCurator } from "@/lib/auth/authorize";
import { getCurrentUser } from "@/lib/supabase/server";

import { createEntryAction } from "../actions";

/**
 * Curator "create entry" page (`/admin/entries/new`).
 *
 * Lives under the already middleware-protected `/admin` group. The server-side
 * curator re-check here is defense in depth — the page never renders the form
 * for a missing session or a non-curator even if the middleware matcher were
 * ever misconfigured. Renders `EntryForm` in create mode wired to the create
 * Server Action.
 */
export default async function NewEntryPage() {
  const user = await getCurrentUser();

  if (!isCurator(user)) {
    redirect("/admin/login");
  }

  return (
    <main>
      <EntryForm action={createEntryAction} />
    </main>
  );
}
