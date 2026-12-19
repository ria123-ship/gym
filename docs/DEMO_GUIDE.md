# Client demo (use a separate demo project; test mode only)
1. Show `/datavero`, then the customer site `/?gym=demo-fitness-studio` (labelled DEMO).
2. Ask the assistant a known question, then an unknown one → show consent form → enquiry.
3. Register with your own email, pay with Razorpay test card; show the pending state, then activation after the webhook, and `/card/<code>`.
4. `/admin`: Overview, Members (search, CSV), Leads, Plans, Analytics.
5. Automation tab: **Run now** for E (renewal) and H (daily report); show honest run log, failures and Retry.
Never use real customers' contacts in the demo gym.

## Live-flow additions
- Customer: `/` → Join → create account → verify email → register → note the **membership ID**. Registration email arrives only if your address is in `EMAIL_ALLOWLIST`.
- Owner (`/admin`, second window): the new member appears automatically (status pending). Click **Mark paid (offline)** (or pay via Razorpay test) → status active, card at `/account`.
- Automation tab: **Run now** on E after shifting a demo membership expiry; run it twice to show duplicate prevention.
