# Deployment
1. **Supabase**: new project; run migrations 0001–0005 in order; seed only in a *demo* project. Create the owner user and `gym_staff` row (see README).
2. **Backend** (any always-on Python host): `pip install -r requirements.txt`; start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`; set all backend env vars from `.env.example`; set `CORS_ORIGINS` and `PUBLIC_APP_URL` to the frontend URL. Run **one** instance (scheduler). Free hosts that sleep will miss scheduled jobs.
3. **Frontend** (Vercel): root `frontend`, build `npm run build`, set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL`, `VITE_CONTACT_EMAIL`. `vercel.json` rewrites make `/admin`, `/card/*`, `/datavero` work.
4. **Razorpay**: test keys; webhook `https://<backend>/api/webhooks/razorpay` (events payment.captured, order.paid, payment.failed). Live mode only after full testing and KYC.
5. **Email**: verify a sending domain in Resend. 6. Keep demo and production in **separate Supabase projects**.
