# ICT class attendance

Attendance and fees for one ICT class, in **LKR**.

Students each have an account. The teacher runs the class. A shared classroom screen marks a student present when they enter their student ID. This branch uses Supabase Auth and Postgres. It does not use the old SQLite database, and it does not change `master` or the live Vercel site.

npm workspaces, Node.js 22 or newer (not Bun):

- `apps/web` — Next.js screens
- `apps/api` — optional health check
- `packages/core` — dates, LKR formatting, attendance rules, Supabase server clients
- `supabase/migrations` — Postgres schema and row level security

## Run locally

```bash
npm install
npm run dev:web
```

Open [http://localhost:3000](http://localhost:3000).

Until the three server variables below are set, every screen shows **Connect Supabase** and does not load class data. `npm run typecheck` and `npm run build` succeed in that state.

The optional API is health only:

```bash
npm run dev
```

- Web: [http://localhost:3000](http://localhost:3000)
- API health: [http://localhost:4000/api/health](http://localhost:4000/api/health)

## Connect Supabase

1. Create a project at [supabase.com](https://supabase.com). A database that already has the older `attendance` and `payments` tables can keep those rows. This migration does not drop or overwrite them.
2. In the Supabase dashboard, open **SQL Editor**, paste `supabase/migrations/20261207120000_tuition.sql`, and run it. New present marks are stored in `tuition_attendance`. New fees are stored in `tuition_payments`.
3. Open **Authentication → Sign In / Providers → Email** and turn **Confirm email** off, so a new student can sign in immediately. Accounts the teacher creates are already confirmed.
4. Open **Project Settings → API** and copy the project URL, the `anon` `public` key, and the `service_role` key.
5. Copy `.env.example` to `.env.local` in the repo root and set:

| Variable | Where it is used |
| --- | --- |
| `SUPABASE_URL` | Server only. Project URL. |
| `SUPABASE_ANON_KEY` | Server only. Signed-in requests, so row level security applies. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Creating or removing a student login, resetting a password, and the health counts. |

Do not prefix these with `NEXT_PUBLIC_` or `VITE_`. Do not commit `.env.local`. Restart `npm run dev:web` after saving it.

6. Open `/signup` and create the **teacher** account first. Only one teacher is allowed. After that, the teacher can add students, or a student can register with a student ID, display name, email, and password.
7. Put `/classroom` on the shared screen. That page is not the teacher dashboard and not a signed-in profile. An unknown student ID is rejected.

`/api/health` reports `"mode": "unconfigured"` before the variables are set, and `"mode": "remote"` with `"engine": "supabase"` after the migration has run.

## How the class works

- A day is a normal class day or a holiday. The teacher marks holidays. Holidays are not absences.
- **Present:** the student checks in with their own student ID, someone enters that ID on the classroom screen, or the teacher marks it.
- **Absent:** a class day on or before today with no present mark.
- Check-in for today still records present if the teacher has not opened the day yet. That check-in opens the day.
- The student profile shows only that student's present marks, absences, holidays, and payments.
- There is no student directory for students. Postgres row level security stops a student from reading another student's profile, attendance, or payments.
- Only the teacher can write payments. A payment is a student, a month, an amount in LKR, a paid-on date when it is paid, and an optional note. It can stay due until the teacher marks it paid.

Personal data is the student ID, display name, email, and password. There is no phone, address, NIC, or parent field.

## This branch does not deploy

`master` and [https://ict-class-fee-tracker.vercel.app](https://ict-class-fee-tracker.vercel.app) stay on the previous app until someone merges and deploys this branch on purpose. Do not point the live site at this database as part of opening the pull request.

`scripts/copy-sqlite-to-supabase.mjs` and `scripts/verify-storage.mjs` refuse to run. They belonged to the SQLite app.
