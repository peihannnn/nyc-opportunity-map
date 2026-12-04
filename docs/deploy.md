# Deploying

> **Status: not deployed.** This is a checklist for a first deploy to Vercel plus
> a hosted Supabase project. Steps marked **UNVERIFIED** have not been run.

## Before you deploy: decide what the public site will show

The public directory reads the `entries` table, which is filled only by a
curator approving a candidate (or by the development seed).

- **Real listings:** after `npm run ingest:open-data`, run `npm run map:report`
  to see which Jobs NYC candidates are publishable, then sign in as a curator at
  `/admin/intelligence` and approve a selection. Approval is deliberately manual:
  automation proposes, a person publishes. Training (SBS) candidates cannot be
  published; see the README.
- **Hand-written seed (`data/seed.dev.json`)**: fine for a staging check, but
  these are not real listings. Do not present them as such, and do not leave
  them mixed with real listings on a public demo.

## Environment variables

Set these in Vercel (Project Settings, Environment Variables). Never paste real
values into chat, issues, or committed files.

| Variable                                | Visibility  | Notes                                                     |
| --------------------------------------- | ----------- | --------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`              | public      | Supabase project URL                                      |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`  | public      | Safe for the browser; RLS still applies                   |
| `SUPABASE_SECRET_KEY`                   | server-only | Bypasses RLS. Never `NEXT_PUBLIC_`                        |
| `DATABASE_URL`                          | server-only | Supabase **transaction pooler** string (port 6543)        |
| `CRON_SECRET`                           | server-only | Long random string; protects `/api/health-check`          |
| `NEXT_PUBLIC_APP_URL`                   | public      | The deployed URL, used in the health-check User-Agent     |
| `ANTHROPIC_API_KEY`, `EXTRACTION_MODEL` | server-only | Only needed where you run extraction, not for the web app |

## Steps

> The Supabase CLI login (`npx supabase login`) needs an interactive terminal;
> run it in Terminal, not through an agent. The database clients disable
> prepared statements so they work behind the transaction pooler.

1. **Create a hosted Supabase project.** Note its URL, publishable key, secret
   key, and database connection string from the dashboard.
2. **Apply migrations** to the hosted database. **UNVERIFIED** against a hosted
   project: the repo's migrations in `supabase/migrations/` are tested only on
   the local stack (`npm run db:migration:smoke`). Review the SQL, then apply it
   with the Supabase CLI (`npx supabase link --project-ref <ref>` then
   `npx supabase db push`) or run the files in order in the SQL editor. Confirm
   RLS is enabled on every table afterward.
3. **Create a curator user** in Supabase Auth and set its `app_metadata.role` to
   `curator` (see `docs/admin-auth.md`). Without this, `/admin` redirects to
   login by design.
4. **Create the Vercel project** from this repository and add the variables above.
5. **Seed (staging only)**: `npm run db:seed:dev` against the hosted
   `DATABASE_URL` writes hand-written data. The seed script refuses a non-empty
   database unless you pass `--replace`; read `scripts/seed.ts` before pointing
   it at anything shared.
6. **Weekly health check**: `vercel.json` schedules `/api/health-check` for
   Mondays at 09:00 UTC. Vercel Cron sends the `CRON_SECRET` as a bearer token
   when that variable is set (**UNVERIFIED** here; confirm in the Vercel docs and
   the first cron run's logs). The handler returns 401 for any other caller.

## Post-deploy smoke checklist

Do each in a private window and record what you actually saw.

- [ ] `/` loads and links work
- [ ] `/directory` lists entries; a filter changes the URL and results
- [ ] `/directory/<id>` shows source link and verification date
- [ ] `/map` renders markers and the text list
- [ ] `/admin` redirects to `/admin/login` when signed out
- [ ] `curl -i https://<your-domain>/api/health-check` returns `401`
- [ ] Browser devtools: no secret key appears in any network response or bundle
- [ ] GitHub Actions on `main` is green

## Screenshots for the README

Save under `docs/screenshots/` using real data only, desktop and mobile widths:

1. Home (`/`)
2. Directory with a filter applied
3. A listing detail page showing evidence and verification date
4. The curator review page for a candidate (`/admin/intelligence/<id>`)

Add them, and a short GIF, to the README only after the pages above are checked.
