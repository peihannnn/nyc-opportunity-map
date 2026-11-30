import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";

/**
 * Server-side Supabase client for reading/validating the auth session in
 * Server Components, Server Actions, and Route Handlers.
 *
 * Uses only the publishable (anon) key — NEVER the service-role secret. The
 * client reads and writes the Supabase session cookie through Next's async
 * `cookies()` store (Next 15 makes `cookies()` async, so it is awaited here).
 *
 * This is separate from the Drizzle DB clients in `lib/db/*`. Those hold a
 * privileged `DATABASE_URL` connection for data access; this client handles
 * only authentication/session state.
 *
 * Cookie writes are wrapped in try/catch because `cookies().set` throws when
 * called from a Server Component render (where the response is read-only). In
 * that context the session is refreshed by the middleware instead, so the
 * failed write is safe to ignore.
 */
export async function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set to create the server Supabase client.",
    );
  }

  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component render where cookies are read-only.
          // The middleware refreshes the session cookie on the response, so
          // this write can be safely ignored.
        }
      },
    },
  });
}

/**
 * Resolve the currently authenticated user, or null when no valid session
 * exists.
 *
 * Uses `getUser()` (not `getSession()`), which revalidates the token against
 * the Supabase Auth server rather than trusting the unverified cookie payload.
 */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ?? null;
}
