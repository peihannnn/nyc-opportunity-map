import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

import { decideAdminAccess } from "@/lib/auth/authorize";

/**
 * Next.js middleware: refresh the Supabase session cookie on every matched
 * request and enforce access to the `/admin` route group.
 *
 * Session handling follows the `@supabase/ssr` middleware pattern: a mutable
 * `NextResponse` is created, the Supabase server client reads the request
 * cookies and writes any refreshed auth cookies onto BOTH the request (so a
 * later server component sees them) and the response (so the browser stores
 * them). `getUser()` revalidates the token against the Auth server.
 *
 * Authorization is delegated to the pure `decideAdminAccess` helper so the
 * redirect logic is unit-testable without the Next runtime. The curator claim
 * (`app_metadata.role === 'curator'`) is enforced here, not just presence of a
 * session: a signed-in non-curator is redirected to the login page with an
 * `unauthorized` flag and never reaches admin content.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // If Supabase env is not configured, do not crash the whole site. Only the
  // admin group depends on auth; deny it (redirect to login) and let public
  // pages through.
  if (!url || !publishableKey) {
    if (request.nextUrl.pathname.startsWith("/admin")) {
      const decision = decideAdminAccess(request.nextUrl.pathname, null);
      if (decision.type === "redirect") {
        return NextResponse.redirect(new URL(decision.to, request.url));
      }
    }
    return response;
  }

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // IMPORTANT: getUser() must run so the session cookie is refreshed. Do not
  // insert logic between client creation and this call (per Supabase SSR docs).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (request.nextUrl.pathname.startsWith("/admin")) {
    const decision = decideAdminAccess(request.nextUrl.pathname, user);
    if (decision.type === "redirect") {
      return NextResponse.redirect(new URL(decision.to, request.url));
    }
  }

  return response;
}

export const config = {
  /**
   * Run on everything EXCEPT Next internals and static assets. Keeping the
   * middleware off static files avoids needless session refreshes and lets the
   * CDN serve assets untouched. The negative lookahead excludes `_next/static`,
   * `_next/image`, the favicon, and common image/asset extensions.
   */
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?|ttf|map)$).*)",
  ],
};
