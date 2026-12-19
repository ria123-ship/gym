# Testing checklist
Status: EXECUTED = actually run; NOT RUN = written/planned only.
| Scenario | Status |
|---|---|
| Webhook signature valid/tampered/wrong secret | EXECUTED (unit) |
| Expiry calculation | EXECUTED (unit) |
| Amount/currency mismatch detection | EXECUTED (unit) |
| Workflow status honesty (all ok / partial / failed) | EXECUTED (unit) |
| AI input sanitising, output validation, bad action dropped | EXECUTED (unit) |
| Cross-gym data access (RLS), unauthorized writes, DB metrics, member-ID uniqueness, duplicate notification/webhook keys | EXECUTED (14 DB tests) |
| Frontend type-check and build | EXECUTED |
| Successful / invalid / duplicate registration (live API) | NOT RUN |
| Sandbox payment success / failure | NOT RUN |
| Duplicate payment webhook | NOT RUN (logic written) |
| Unauthorized dashboard access in browser | NOT RUN |
| Renewal reminder run; duplicate prevention | NOT RUN |
| Email delivery failure recorded | NOT RUN |
| Trial booking conflicts | NOT APPLICABLE (feature not built) |
| AI question outside knowledge base (live Gemini) | NOT RUN |
| Mobile responsiveness in a browser | NOT RUN |
Run unit tests: `cd backend && python -m pytest tests` (27 passing at last run).
