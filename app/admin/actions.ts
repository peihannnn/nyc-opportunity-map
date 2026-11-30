"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/**
 * Sign the current curator out and return to the login page.
 *
 * A Server Action invoked from the admin dashboard's sign-out control. It calls
 * `supabase.auth.signOut()` on the server client (which clears the session
 * cookie), then redirects to `/admin/login`. The middleware will deny any
 * subsequent `/admin` request now that the session is gone.
 */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
