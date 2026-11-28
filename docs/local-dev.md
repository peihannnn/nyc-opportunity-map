# Local Development

This document describes how to run the Opportunity Map local development stack
(Postgres + Supabase Studio) and how to configure environment variables.

> **Status:** The local stack cannot run yet. The required tools (Docker
> Desktop and the Supabase CLI) are **not installed** in this environment, and
> `supabase/config.toml` has **not** been generated. Installing the tools and
> running `supabase init` / `supabase start` are pending manual steps awaiting
> user approval (see [Pending steps](#pending-steps)).

## Prerequisites

Both of the following must be installed **before** the local stack can run.
Neither is installed yet in this environment:

- **Docker Desktop** — the Supabase local stack runs its Postgres database and
  Studio UI inside Docker containers. Docker must be installed and running.
- **Supabase CLI** — used to initialize and boot the local stack
  (`supabase init`, `supabase start`).

Installing these is a manual step that has not been performed yet. Do not
assume the commands below will succeed until the prerequisites are in place.

## Intended workflow (once tools are installed)

1. **Initialize the Supabase project files** (one-time):

   ```bash
   supabase init
   ```

   This generates the `supabase/` directory and `supabase/config.toml`.

   > `supabase/config.toml` is **not** yet present in this repository because
   > `supabase init` has not been run. It is intentionally deferred until the
   > Supabase CLI is installed and approved. Do not hand-author this file.

2. **Boot the local stack:**

   ```bash
   supabase start
   ```

   This boots a local Postgres database and Supabase Studio via Docker. On
   first run it downloads container images, which can take several minutes.

## Expected local service URLs

When `supabase start` completes, it prints the local service URLs and keys.
The values below are the **standard Supabase CLI defaults** — treat them as the
expected values and **confirm them against the actual `supabase start`
output**, which is the source of truth:

| Service      | Maps to env var              | Default URL (confirm against CLI output)                 |
| ------------ | ---------------------------- | -------------------------------------------------------- |
| API          | `NEXT_PUBLIC_SUPABASE_URL`   | `http://localhost:54321`                                 |
| Database     | `DATABASE_URL`               | `postgresql://postgres:postgres@localhost:54322/postgres` |
| Studio (UI)  | —                            | `http://localhost:54323`                                 |

`supabase start` also prints the local `anon` key and `service_role` key — use
those for `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.

## Configuring environment variables

1. Copy the example file to your local, gitignored env file:

   ```bash
   cp .env.local.example .env.local
   ```

2. Fill in `.env.local` with the real values from the `supabase start` output
   (local) or the Supabase dashboard (cloud). `.env.local` is gitignored and
   must never be committed.

See `.env.local.example` for the full list of variables and which are public
(`NEXT_PUBLIC_*`) versus server-only (`DATABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`).

## Pending steps

The following steps are **not yet done** and require user approval before
proceeding (they involve installing tools, running the CLI, or creating cloud
resources):

- [ ] Install Docker Desktop
- [ ] Install the Supabase CLI
- [ ] Run `supabase init` (generates `supabase/config.toml`)
- [ ] Run `supabase start` and confirm the local Postgres connection + Studio UI
- [ ] Create a cloud Supabase project in the dashboard for staging/production
      (record project URL and anon/service-role keys)
