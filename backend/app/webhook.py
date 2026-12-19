import json, os
import httpx
from fastapi import APIRouter, HTTPException, Request
from .db import db
from .payments import now_iso
from .payments import *
from .activation import finalize_payment

router = APIRouter()
RZP = "https://api.razorpay.com/v1"

def create_order(amount_paise: int, payment_id: str):
    kid, sec = os.getenv("RAZORPAY_KEY_ID"), os.getenv("RAZORPAY_KEY_SECRET")
    if not kid or not sec: return None  # not configured: caller reports honestly
    r = httpx.post(f"{RZP}/orders", auth=(kid, sec), timeout=15,
                   json={"amount": amount_paise, "currency": "INR", "receipt": payment_id, "notes": {"payment_id": payment_id}})
    if r.status_code != 200: raise HTTPException(502, "Payment provider error")
    return r.json()

def send_email(gym_id, member_id, to, subject, html, dedupe):
    """Records the REAL outcome in notifications; never raises."""
    row = {"gym_id": gym_id, "member_id": member_id, "channel": "email", "template": subject, "dedupe_key": dedupe}
    key = os.getenv("RESEND_API_KEY")
    try:
        if not key: raise RuntimeError("Email provider not configured")
        r = httpx.post("https://api.resend.com/emails", timeout=15, headers={"Authorization": f"Bearer {key}"},
                       json={"from": os.getenv("EMAIL_FROM"), "to": [to], "subject": subject, "html": html})
        if r.status_code >= 300: raise RuntimeError(f"Resend {r.status_code}")
        row.update(status="sent", sent_at=now_iso())
    except Exception as e:
        row.update(status="failed", error=str(e)[:200])
    db.table("notifications").upsert(row, on_conflict="gym_id,dedupe_key", ignore_duplicates=True).execute()

def activate(pay: dict):
    # Conditional update = idempotent: only one event can move pending -> paid.
    done = db.table("payments").update({"status": "paid"}).eq("id", pay["id"]).eq("status", "pending").execute().data
    return bool(done)

@router.post("/api/webhooks/razorpay")
async def razorpay_webhook(req: Request):
    raw = await req.body()
    if not verify_signature(raw, req.headers.get("X-Razorpay-Signature"), os.getenv("RAZORPAY_WEBHOOK_SECRET", "")):
        raise HTTPException(400, "Invalid signature")
    event_id = req.headers.get("X-Razorpay-Event-Id")
    if not event_id: raise HTTPException(400, "Missing event id")
    body = json.loads(raw)
    try:  # PK on event_id: second insert fails -> already handled
        db.table("webhook_events").insert({"event_id": event_id, "provider": "razorpay", "payload": body}).execute()
    except Exception:
        return {"status": "duplicate_ignored"}
    ent = body.get("payload", {}).get("payment", {}).get("entity", {})
    p = db.table("payments").select("*").eq("gateway_order_id", ent.get("order_id")).limit(1).execute().data
    if not p: return {"status": "unknown_order"}
    p = p[0]; ev = body.get("event")
    if ev == "payment.failed":
        db.table("payments").update({"status": "failed"}).eq("id", p["id"]).eq("status", "pending").execute()
    elif ev in ("payment.captured", "order.paid"):
        if not amount_matches(ent, p["amount_paise"]):
            db.table("webhook_events").update({"processed_at": None}).eq("event_id", event_id).execute()
            raise HTTPException(422, "Amount/currency mismatch: not activated")
        finalize_payment(p, ent.get("id"), "razorpay")
    db.table("webhook_events").update({"processed_at": now_iso()}).eq("event_id", event_id).execute()
    return {"status": "processed"}

@router.get("/api/payments/{payment_id}/status")
def pay_status(payment_id: str):
    p = db.table("payments").select("status, memberships(card_code)").eq("id", payment_id).limit(1).execute().data
    if not p: raise HTTPException(404, "Not found")
    return {"status": p[0]["status"], "card_code": (p[0]["memberships"] or {}).get("card_code")}

@router.get("/api/card/{code}")
def card(code: str):
    r = db.table("memberships").select("status,expires_on,members(full_name),membership_plans(name),gyms(name)").eq("card_code", code).limit(1).execute().data
    if not r: raise HTTPException(404, "Card not found")
    m = r[0]
    return {"name": m["members"]["full_name"], "plan": m["membership_plans"]["name"], "gym": m["gyms"]["name"], "status": m["status"], "expires_on": m["expires_on"]}
