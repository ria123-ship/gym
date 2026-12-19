# Datavero GymFlow AI
*Your Gym. Your Customers. On Autopilot.* A multi-tenant gym management MVP: public gym site with verified customer sign-up, owner dashboard driven by real database records, scheduled automations with honest run logs, and optional Gemini assistant and Razorpay (test mode).

**Honest status:** see [docs/STATUS.md](docs/STATUS.md). Core database/security logic is tested; integrations need your credentials and have not been run live.

## Stack
React + TypeScript + Tailwind + Recharts · FastAPI · Supabase (Postgres, Auth, RLS, Realtime) · Resend · Razorpay (optional) · Gemini (optional)

## Quick start (about 30 minutes)
1. **Supabase**: create a free project. SQL editor: run `supabase/migrations/0001…0006` in order, then `supabase/seed.sql` (demo gym + fictional customers; *demo project only*).
2. **Auth settings** (Authentication → Providers → Email): enable *Confirm email*. URL configuration: set Site URL to your frontend URL and add `http://localhost:5173/**` to redirect URLs. The built-in mailer is rate-limited; for more than a few test emails configure custom SMTP (Resend offers SMTP).
3. **Keys**: copy `.env.example` → `backend/.env` (backend) and `frontend/.env` (`VITE_*` only; never the service-role key).
4. **Email**: set `RESEND_API_KEY`, `EMAIL_FROM`. Resend's sandbox sender can only deliver to your own account address. Mail is sent **only** to `EMAIL_ALLOWLIST` (comma-separated) unless `EMAIL_ALLOW_ALL=true`.
5. **Backend**: `cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload`
6. **Frontend**: `cd frontend && npm install && npm run dev`
7. **Demo owner**: `cd backend && DEMO_OWNER_EMAIL=you@example.com DEMO_OWNER_PASSWORD=... python ../scripts/create_demo_owner.py`, then sign in at `/admin`.

## Scheduled jobs
- Local: the in-process scheduler runs E (09:00 IST), G (00:10), H (20:00) when `ENABLE_SCHEDULER=true`.
- Production on sleeping free hosts: set `ENABLE_SCHEDULER=false`, set `CRON_SECRET`, and add GitHub repo secrets `CRON_SECRET` and `API_URL`. `.github/workflows/cron.yml` calls `POST /api/cron/{E|G|H}` on schedule (GitHub cron is best-effort and may be delayed). The demo gym is skipped unless `SCHEDULE_DEMO=true`; use **Run now** in the dashboard.

## Deploy
Frontend → Vercel (root `frontend`, env `VITE_*`; `vercel.json` handles routes). Backend → any Python host with start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (verify current free-tier limits). Keep demo and production in separate Supabase projects. Details: [docs/DEPLOY.md](docs/DEPLOY.md).

## Optional integrations (the core MVP works without them)
- Gemini assistant: `GEMINI_API_KEY`. Razorpay test mode: keys + webhook `/api/webhooks/razorpay`. Without Razorpay the owner confirms payment via **Mark paid (offline)**, which is audit-logged and labelled `offline`.

## Tests
`cd backend && python -m pytest tests` · `cd supabase/tests && npm i && npm test` (migrations + RLS + metrics on embedded Postgres) · `cd frontend && npx tsc --noEmit && npm run build`

## Demo
[docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) · API: [docs/API.md](docs/API.md) · Security: [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md)
