# Local development

How to run Opportunity Map locally and what each environment variable is for.

## Prerequisites

- Node.js 20+
- Docker Desktop (running)
- Supabase CLI (installed through the project's dev dependencies: use `npx supabase ...`)

## First run

```bash
npm install
cp .env.local.example .env.local
npx supabase start          # prints local URLs and keys
```

Copy the values printed by `supabase start` into `.env.local`:

| `.env.local` variable                  | Source                                                                     |
| -------------------------------------- | -------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | API URL (default `http://localhost:54321`)                                 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key                                                            |
| `SUPABASE_SECRET_KEY`                  | secret key (server-only)                                                   |
| `DATABASE_URL`                         | DB URL (default `postgresql://postgres:postgres@localhost:54322/postgres`) |
| `CRON_SECRET`                          | any long random string                                                     |

The output of `supabase start` is the source of truth for the defaults above.
`.env.local` is gitignored; never commit it. See `.env.local.example` for which
variables are public (`NEXT_PUBLIC_*`) and which are server-only.

Then load data and start the app:

```bash
npm run db:seed:dev          # hand-written development seed (local only)
npm run dev                  # http://localhost:3000
```

## Real source data

```bash
npm run ingest:open-data     # fetches Jobs NYC + SBS courses, creates candidates
npm run extract:open-data    # dry run: counts candidates needing LLM extraction
```

Extraction calls the Anthropic API only with `-- --run`. It needs
`ANTHROPIC_API_KEY` in `.env.local` (or an `ant auth login` profile). See the
extraction and eval scripts' header comments for flags.

## Checks

```bash
npm run format:check && npm run typecheck && npm run lint && npm test && npm run build
npm run db:migration:smoke   # needs `supabase start`
npm run test:db              # needs `supabase start`
```

## Troubleshooting

- `ECONNREFUSED 127.0.0.1:54322`: Docker or the Supabase stack is not running.
  Start Docker, then `npx supabase start`.
- Port conflicts: `npx supabase stop --no-backup`, free the ports in
  `supabase/config.jsonc`, then start again.
- `Migration smoke tests refuse non-local DATABASE_URL hosts`: use the local URL
  from `npx supabase status`. The guard is intentional; do not bypass it.
