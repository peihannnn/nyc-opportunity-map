/**
 * Pure authorization helpers for the curator admin surface.
 *
 * These functions contain the ONLY definition of "who counts as a curator" and
 * the redirect decision for the `/admin` route group. They are deliberately
 * free of any Next.js, Supabase network, or `server-only` dependency so they
 * can be unit-tested directly under Vitest and reused from both the middleware
 * and server components.
 *
 * The approved auth model (see design.md, RLS + auth sections):
 *   - A curator is identified SOLELY by the TRUSTED `app_metadata.role` claim
 *     equal to `'curator'`. `app_metadata` is server-controlled and embedded in
 *     the signed JWT, which is why the Entry RLS policy keys on it.
 *   - `user_metadata` is user-editable and MUST NEVER be used for
 *     authorization. A user with `user_metadata.role === 'curator'` but no
 *     matching `app_metadata` claim is NOT a curator and must be denied.
 */

/** The claim value that marks an account as the curator. */
export const CURATOR_ROLE = "curator" as const;

/**
 * The minimal shape of a Supabase user needed for an authorization decision.
 * Kept structural (not importing the Supabase `User` type) so this module has
 * no dependency on the Supabase SDK and stays trivially testable. The real
 * Supabase `User` is assignable to this shape.
 */
export interface AuthorizableUser {
  app_metadata?: {
    role?: unknown;
    [key: string]: unknown;
  } | null;
  user_metadata?: {
    role?: unknown;
    [key: string]: unknown;
  } | null;
}

/**
 * Extract the trusted role claim from a user's `app_metadata`.
 *
 * Reads ONLY `app_metadata.role`. `user_metadata` is intentionally ignored.
 * Returns the role as a string when present and string-typed, otherwise null.
 */
export function getTrustedRole(
  user: AuthorizableUser | null | undefined,
): string | null {
  const role = user?.app_metadata?.role;
  return typeof role === "string" ? role : null;
}

/**
 * Whether the given user is the authorized curator.
 *
 * True if and only if the user exists and its TRUSTED `app_metadata.role`
 * claim equals `'curator'`. A null/undefined user is denied. A user whose
 * curator claim lives only in `user_metadata` is denied — this function must
 * never be fooled by user-editable metadata.
 */
export function isCurator(user: AuthorizableUser | null | undefined): boolean {
  return getTrustedRole(user) === CURATOR_ROLE;
}

/** The decision the admin middleware makes for an incoming request. */
export type AdminAccessDecision =
  { type: "allow" } | { type: "redirect"; to: string };

/** The login route within the admin group. */
export const ADMIN_LOGIN_PATH = "/admin/login";

/**
 * Query-string flag appended to the login redirect when a signed-in account
 * reaches the admin area WITHOUT the curator claim, so the login page can show
 * a clear "this account is not authorized" message.
 */
export const UNAUTHORIZED_FLAG = "unauthorized";

/**
 * Decide whether a request to the `/admin` route group may proceed.
 *
 * This is the pure core of the middleware, factored out so the redirect logic
 * can be unit-tested without the Next.js runtime.
 *
 * Rules:
 *   - The login page itself (`/admin/login`) is always allowed so users can
 *     reach it to sign in.
 *   - Any other `/admin/**` path with no authenticated user redirects to the
 *     login page.
 *   - An authenticated user WITHOUT the curator claim is redirected to the
 *     login page with the `unauthorized` flag (the claim check is enforced, not
 *     weakened — a non-curator never reaches admin content).
 *   - An authenticated curator is allowed.
 *
 * @param pathname  the request pathname (e.g. `/admin`, `/admin/login`)
 * @param user      the resolved Supabase user, or null when unauthenticated
 */
export function decideAdminAccess(
  pathname: string,
  user: AuthorizableUser | null | undefined,
): AdminAccessDecision {
  const isLoginPath =
    pathname === ADMIN_LOGIN_PATH ||
    pathname.startsWith(`${ADMIN_LOGIN_PATH}/`);

  if (isLoginPath) {
    return { type: "allow" };
  }

  if (!user) {
    return { type: "redirect", to: ADMIN_LOGIN_PATH };
  }

  if (!isCurator(user)) {
    return {
      type: "redirect",
      to: `${ADMIN_LOGIN_PATH}?${UNAUTHORIZED_FLAG}=1`,
    };
  }

  return { type: "allow" };
}
