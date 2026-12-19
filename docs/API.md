# API
| Method & path | Auth | Purpose |
|---|---|---|
| GET /health | none | liveness |
| POST /api/enquiries | none, rate-limited | enquiry + lead (consent required) |
| POST /api/register | none, rate-limited | member + pending membership/payment + Razorpay order |
| POST /api/webhooks/razorpay | HMAC signature | verify payment, activate membership |
| GET /api/payments/{id}/status | payment id | status (+card code if paid) |
| GET /api/card/{code} | card code | public card details |
| GET /api/assistant/status, POST /api/assistant | none, rate-limited | AI assistant |
| POST /api/gyms/{g}/automation/{code}/run | staff owner/admin JWT | manual workflow run |
| POST /api/gyms/{g}/automation/runs/{id}/retry | staff owner/admin JWT | retry failed run |
| POST /api/demo-requests | none, rate-limited | Datavero demo request |
