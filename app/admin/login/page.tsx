"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";

import { isCurator } from "@/lib/auth/authorize";
import { createClient } from "@/lib/supabase/client";

/**
 * Curator sign-in page.
 *
 * A Client Component that signs in with Supabase Auth's `signInWithPassword`
 * using the browser client (publishable key only — no secret ever reaches the
 * browser). There is no sign-up link: public sign-ups are disabled, and the
 * single curator account is provisioned manually (see docs/admin-auth.md).
 *
 * Error handling per the approved model:
 *   - Invalid credentials -> generic "Invalid email or password" (no hint about
 *     which field was wrong).
 *   - A valid sign-in whose account LACKS the trusted `app_metadata.role =
 *     'curator'` claim -> the account is signed back out and a clear "this
 *     account is not authorized" message is shown. The claim check is never
 *     weakened.
 *   - On successful curator sign-in -> redirect to `/admin`.
 *
 * Errors are rendered in an `aria-live` region and associated with the form so
 * screen readers announce them (Requirement 7.5).
 */
const GENERIC_CREDENTIAL_ERROR = "Invalid email or password.";
const NOT_AUTHORIZED_ERROR =
  "This account is not authorized to access the curator area.";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    // Surface the not-authorized state when the middleware redirected a
    // signed-in non-curator here.
    searchParams.get("unauthorized") ? NOT_AUTHORIZED_ERROR : null,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const supabase = createClient();
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({ email, password });

      if (signInError || !data.user) {
        setError(GENERIC_CREDENTIAL_ERROR);
        return;
      }

      // Enforce the curator claim client-side as well: a signed-in non-curator
      // must not be treated as logged in. Sign them back out and explain.
      if (!isCurator(data.user)) {
        await supabase.auth.signOut();
        setError(NOT_AUTHORIZED_ERROR);
        return;
      }

      // Full navigation so the middleware re-runs with the fresh session cookie.
      router.replace("/admin");
      router.refresh();
    } catch {
      setError(GENERIC_CREDENTIAL_ERROR);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <h1 className="text-2xl font-semibold text-gray-900">Curator sign in</h1>
      <p className="mt-2 text-sm text-gray-600">
        Sign in to manage Directory entries. Access is limited to the authorized
        curator account.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
        {error ? (
          <div
            role="alert"
            aria-live="assertive"
            className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        ) : null}

        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-gray-900"
          >
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={error ? true : undefined}
            className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-gray-900"
          >
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={error ? true : undefined}
            className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}

/**
 * Page wrapper. `AdminLoginForm` calls `useSearchParams()` (to surface the
 * middleware's `unauthorized` redirect flag), which Next requires to be inside
 * a Suspense boundary during static prerender.
 */
export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
          <h1 className="text-2xl font-semibold text-gray-900">
            Curator sign in
          </h1>
        </main>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
