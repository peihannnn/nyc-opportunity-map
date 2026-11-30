# Admin Auth — Local Curator Setup

This document describes how the curator admin sign-in works and the **local-only**
steps to create the single curator account in your local Supabase stack.

> **Scope:** This is for LOCAL development against `supabase start`
> (API `http://127.0.0.1:54321`, Studio `http://127.0.0.1:54323`). The
> production curator account is provisioned separately in Task 16.2 against the
> real Supabase project. Do not use real/production credentials here.

## How admin auth works

- Admin sign-in uses **Supabase Auth email + password**. The browser client
  (`lib/supabase/client.ts`) uses only the **publishable (anon) key** — the
  server secret key is never sent to the browser.
- The `/admin` route group is protected by `middleware.ts`, which validates the
  Supabase session cookie server-side via `@supabase/ssr` on every request.
- A user counts as the **curator** only if its **trusted `app_metadata.role`
  claim equals `curator`**. This claim is server-controlled and embedded in the
  signed JWT — it is the same claim the Entry RLS policies check.
- **`user_metadata` is NEVER used for authorization.** It is editable by the
  user and so cannot be trusted. Putting `role: "curator"` in `user_metadata`
  will NOT grant access — the login page and middleware both ignore it.
- A signed-in account WITHOUT the `app_metadata.role = 'curator'` claim is
  denied: the login page signs it back out and shows "this account is not
  authorized", and the middleware redirects it back to `/admin/login`.
- Public sign-ups and anonymous sign-in are disabled in `config.jsonc`, so there
  is no in-app sign-up flow — the curator account is created manually.

## Create the local curator account

Because self sign-up is disabled, create the account directly in the local
stack. There are two options; the Admin API (Option B) is the most reliable way
to set `app_metadata` atomically.

### Option A — Supabase Studio UI

1. Open Studio at `http://127.0.0.1:54323`.
2. Go to **Authentication → Users → Add user**. Enter an email and password
   (for local dev you can use any values, e.g. `curator@example.test`). Enable
   "Auto Confirm User" so you can sign in without an email step.
3. Open the newly created user and find the **App Metadata** (also labeled "Raw
   App Meta Data" / `app_metadata`) field — NOT "User Metadata". Set it to:

   ```json
   { "role": "curator" }
   ```

   Save. Make sure you edited **App Metadata**, not **User Metadata**: only
   `app_metadata` is trusted for authorization.

### Option B — Local Admin API (sets app_metadata in one call)

Run this against the LOCAL stack only. Use the **local** service-role (secret)
key printed by `supabase start` (or read from your `.env.local`
`SUPABASE_SECRET_KEY`). Do not paste the key into committed files.

```bash
# Uses the SUPABASE_SECRET_KEY already in your gitignored .env.local.
# shellcheck disable=SC2155
export SECRET="$(grep '^SUPABASE_SECRET_KEY=' .env.local | cut -d= -f2-)"

curl -s -X POST 'http://127.0.0.1:54321/auth/v1/admin/users' \
  -H "apikey: $SECRET" \
  -H "Authorization: Bearer $SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "curator@example.test",
    "password": "choose-a-local-password",
    "email_confirm": true,
    "app_metadata": { "role": "curator" }
  }'
```

The `app_metadata.role` field in the request body is the trusted claim. Never
put the role in `user_metadata`.

## Verify the login flow locally

1. Ensure `.env.local` has the local values printed by `supabase start`
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the
   server-only `SUPABASE_SECRET_KEY`).
2. Start the app (`npm run dev`) and visit `http://localhost:3000/admin`.
   - Unauthenticated → you are redirected to `/admin/login`.
3. Sign in with the curator account → you land on the `/admin` dashboard
   placeholder.
4. (Optional) Create a SECOND user in Studio WITHOUT the `app_metadata.role`
   claim and sign in as that account → you should see "this account is not
   authorized" and be kept out of `/admin`.
5. Use the **Sign out** control on the dashboard → you are returned to
   `/admin/login` and can no longer reach `/admin`.

> Until the curator account exists with the `app_metadata.role = 'curator'`
> claim, the middleware correctly **denies** all admin access — this is expected
> and the claim check is never weakened to accommodate a missing account.
