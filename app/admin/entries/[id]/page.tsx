import { notFound, redirect } from "next/navigation";

import { EntryForm } from "@/components/admin/EntryForm";
import { isCurator } from "@/lib/auth/authorize";
import { getCurrentUser } from "@/lib/supabase/server";
import { getEntryForEdit } from "@/lib/admin/server-queries";

import { updateEntryAction } from "../actions";

/**
 * Curator "edit entry" page (`/admin/entries/[id]`).
 *
 * Lives under the already middleware-protected `/admin` group; the curator
 * re-check here is defense in depth. Loads ANY entry by id (including hidden or
 * retired rows — curators edit those too) via the server-only
 * `getEntryForEdit`, returns 404 when the id is unknown, and renders
 * `EntryForm` in edit mode wired to the update action with the id pre-bound.
 */

type PageProps = {
  // Next.js 15: params is a Promise.
  params: Promise<{ id: string }>;
};

export default async function EditEntryPage({ params }: PageProps) {
  const user = await getCurrentUser();

  if (!isCurator(user)) {
    redirect("/admin/login");
  }

  const { id } = await params;
  const entry = await getEntryForEdit(id);

  if (entry === null) {
    notFound();
  }

  // Pre-bind the entry id so the action matches the `useActionState` signature.
  const action = updateEntryAction.bind(null, entry.id);

  return (
    <main>
      <EntryForm action={action} initialEntry={entry} />
    </main>
  );
}
