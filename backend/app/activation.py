import html, os
from .db import db
from .jobs import notify_once
from .payments import compute_expiry, new_card_code, now_iso, receipt_no, today_ist

def finalize_payment(p: dict, gateway_payment_id=None, method="razorpay"):
    """Single activation path (webhook or owner-recorded offline payment). Idempotent: only pending->paid once."""
    if not db.table("payments").update({"status": "paid"}).eq("id", p["id"]).eq("status", "pending").execute().data: return None
    ms = db.table("memberships").select("*, membership_plans(duration_days,name), members(full_name,email,member_code)").eq("id", p["membership_id"]).single().execute().data
    start = today_ist(); end = compute_expiry(start, ms["membership_plans"]["duration_days"]); code = new_card_code(); rc = receipt_no(start, p["id"])
    db.table("payments").update({"gateway_payment_id": gateway_payment_id, "method": method, "verified_at": now_iso(), "receipt_no": rc}).eq("id", p["id"]).execute()
    db.table("memberships").update({"status": "active", "starts_on": str(start), "expires_on": str(end), "card_code": code}).eq("id", ms["id"]).execute()
    m = ms["members"]; base = os.getenv("PUBLIC_APP_URL", "http://localhost:5173")
    notify_once(p["gym_id"], ms["member_id"], m["email"], "Your membership is active",
        f"<p>Hi {html.escape(m['full_name'])}, your {html.escape(ms['membership_plans']['name'])} membership ({m['member_code']}) is active until {end}. Receipt {rc}.</p><p><a href='{base}/card/{code}'>Your digital card</a></p>", f"confirm:{p['id']}")
    return {"expires_on": str(end), "card_code": code, "receipt_no": rc}
