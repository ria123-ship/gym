# Datavero GymFlow AI

*Your Gym. Your Customers. On Autopilot.*

A multi-tenant gym management MVP. Customers browse plans and register online; gym owners get a live dashboard, analytics and scheduled automations, all driven by a real PostgreSQL database.

> **Status: MVP in progress.** All demo data is fictional (Demo Fitness Studio). See [docs/STATUS.md](docs/STATUS.md) for exactly what is tested, untested and not built yet.

![Customer site](docs/screenshots/site.png)
![Owner dashboard](docs/screenshots/dashboard.png)

## What it demonstrates
- **Database design:** 20+ relational tables, constraints, migrations and seed data (Supabase PostgreSQL).
- **Security:** Row Level Security so one gym can never read another gym's data, tested on a real Postgres database (14 passing tests).
- **Analytics:** dashboard KPIs and charts calculated from database records with documented formulas, never hardcoded.
- **Automation:** scheduled expiry and renewal workflows with honest run logs, duplicate-notification prevention, manual run and retry.
- **Optional integrations (need your own keys):** Razorpay test-mode payments verified by webhook, Gemini knowledge-base assistant, Resend email.

## Tech stack
React, TypeScript, Tailwind, Recharts · FastAPI · Supabase (PostgreSQL, Auth, RLS, Realtime) · GitHub Actions for scheduling

## Quick start (about 30 minutes)
Requires Python 3.12 (3.14 is too new for some packages) and Node 18+.

1. **Supabase:** create a free project. In the SQL Editor run `supabase/migrations/0001` to `0006` in order, then `supabase/seed.sql` (demo gym and fictional customers; use a demo project only).
2. **Auth settings** (Authentication, Providers, Email): for a quick demo turn off *Confirm email*; for real use turn it on, set the Site URL to your frontend URL and add `http://localhost:5173/**` to the redirect URLs.
3. **Keys:** copy the variable names from `.env.example` into `backend/.env` and `frontend/.env` (`VITE_*` only; never put the service-role key in the frontend).
4. **Backend (PowerShell):**
   ```powershell
   cd backend
   py -3.12 -m venv .venv
   Set-ExecutionPolicy -Scope Process Bypass
   .venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```
5. **Frontend (second terminal):**
   ```powershell
   cd frontend
   Set-ExecutionPolicy -Scope Process Bypass
   npm install
   npm run dev
   ```
6. **Owner login:** in Supabase create a user (Authentication, Users, Auto Confirm), then link it to the demo gym with SQL:
   ```sql
   insert into profiles(id, full_name) select id, 'Demo Owner' from auth.users where email = 'you@example.com' on conflict (id) do nothing;
   insert into gym_staff(gym_id, user_id, role) select '00000000-0000-0000-0000-00000000d001', id, 'owner' from auth.users where email = 'you@example.com' on conflict do nothing;
   ```
   Then sign in at `http://localhost:5173/admin`. (Alternative: `scripts/create_demo_owner.py` with `DEMO_OWNER_EMAIL` and `DEMO_OWNER_PASSWORD` set.)

## Email
Set `RESEND_API_KEY` and `EMAIL_FROM`. Resend's sandbox sender delivers only to your own account address. Mail is sent only to addresses in `EMAIL_ALLOWLIST` unless `EMAIL_ALLOW_ALL=true`. Without these, runs are recorded as failed with the real reason.

## Scheduled jobs
- Locally the in-process scheduler runs renewal reminders (09:00 IST), expiry handling (00:10) and the daily report (20:00) when `ENABLE_SCHEDULER=true`.
- On sleeping free hosts set `ENABLE_SCHEDULER=false` and `CRON_SECRET`, then add GitHub secrets `CRON_SECRET` and `API_URL`. `.github/workflows/cron.yml` calls `POST /api/cron/{E|G|H}` on schedule (GitHub cron is best-effort). The demo gym is skipped unless `SCHEDULE_DEMO=true`; use **Run now** in the dashboard.

## Deploy
Frontend on Vercel (root `frontend`, `VITE_*` env vars; `vercel.json` handles routes). Backend on any Python host (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`). Keep demo and production in separate Supabase projects. Details: [docs/DEPLOY.md](docs/DEPLOY.md).

## Optional integrations
The core MVP works without them. Gemini assistant needs `GEMINI_API_KEY`. Razorpay test mode needs keys and the webhook `/api/webhooks/razorpay`. Without Razorpay the owner confirms payment with **Mark paid (offline)**, which is audit-logged and labelled `offline`.

## Tests
- `cd backend && python -m pytest tests`
- `cd supabase/tests && npm i && npm test` (migrations, RLS and metrics on an embedded Postgres)
- `cd frontend && npx tsc --noEmit && npm run build`

## Known limitations
Trial booking, the full customer dashboard and WhatsApp are not built. Payment, email and AI integrations need your own credentials to run live.

## More
[Demo guide](docs/DEMO_GUIDE.md) · [API](docs/API.md) · [Security review](docs/SECURITY_REVIEW.md) · [Status report](docs/STATUS.md)
