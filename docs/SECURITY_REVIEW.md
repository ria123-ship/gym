# Security review (self-review, not an independent audit)
## In place (written; not penetration-tested)
RLS on every table with gym-scoped policies; service-role key backend-only; payment activation only via HMAC-verified webhook with amount/currency check and idempotency; input validation (pydantic); in-memory rate limits; consent flags on enquiries/notifications; AI input sanitising + output validation; payment status endpoint returns status only.
## Known gaps and risks (fix before real customers)
1. **No email verification / customer login**: anyone can register using another person's email; the 409 duplicate message reveals that an email exists.
2. Staff can set a membership `active` directly via RLS (manual extend). Restrict to owner/admin or move to a backend endpoint with audit log.
3. **Audit logs are never written** (table exists). Data export/deletion/retention controls are not built.
4. Rate limiter is in-memory and keyed on `client.host`; behind a proxy it sees the proxy IP. Use `X-Forwarded-For` handling or a gateway limiter.
5. `classes` and `gyms` are publicly readable (intended for the storefront); review columns before adding sensitive ones.
6. Card URL secrecy rests on an unguessable code; there is no revocation yet.
7. Scheduler runs in-process: one instance only, and sleeping free hosts miss jobs.
8. Cross-gym isolation (RLS) has **not been tested** against a live database.
