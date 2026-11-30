"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser-side Supabase client for the admin login flow.
 *
 * This is CLIENT-SAFE. It uses only the publishable (anon) key, which is
 * designed to be shipped to the browser — access is still constrained by Row
 * Level Security. It must NEVER use `SUPABASE_SECRET_KEY` (the service-role
 * key), which bypasses RLS and is server-only.
 *
 * This is deliberately separate from the Drizzle DB clients in `lib/db/*`,
 * which hold a privileged `DATABASE_URL` connection. Supabase Auth (session
 * cookies, sign-in/out) and the Drizzle data layer are distinct concerns and
 * must not be conflated.
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set to create the browser Supabase client.",
    );
  }

  return createBrowserClient(url, publishableKey);
}
