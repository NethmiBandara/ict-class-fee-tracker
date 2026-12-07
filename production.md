# Production notes

This branch is the Supabase attendance app. It is not what [https://ict-class-fee-tracker.vercel.app](https://ict-class-fee-tracker.vercel.app) serves while `master` still has the previous SQLite and Postgres fee tracker.

Do not deploy this branch, and do not change that Vercel project's environment, until you mean to replace the live site.

When you do deploy `apps/web`, set these server variables on the host. Do not use a `NEXT_PUBLIC_` or `VITE_` prefix.

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Signed-in data API key |
| `SUPABASE_SERVICE_ROLE_KEY` | Teacher account creation and health counts |

Run `supabase/migrations/20261207120000_tuition.sql` in that Supabase project first. Turn off Confirm email under Authentication → Email. See the README for the rest of the setup.

Local SQLite is not used. `scripts/copy-sqlite-to-supabase.mjs` refuses to run.
