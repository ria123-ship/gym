from datetime import date, timedelta
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from .db import db
from .automation import require_admin
from .activation import finalize_payment
from .payments import now_iso, today_ist

router = APIRouter()
def audit(g, actor, action, entity_id, meta=None):
    db.table("audit_logs").insert({"gym_id": g, "actor_id": actor, "action": action, "entity": "membership", "entity_id": entity_id, "meta": meta or {}}).execute()

class Extend(BaseModel): days: int = Field(ge=1, le=366)

@router.post("/api/gyms/{g}/memberships/{mid}/extend")
def extend(g: str, mid: str, body: Extend, req: Request):
    uid = require_admin(req, g)
    r = db.table("memberships").select("*").eq("id", mid).eq("gym_id", g).limit(1).execute().data
    if not r: raise HTTPException(404, "Membership not found")
    ms = r[0]
    if ms["status"] not in ("active", "expired"): raise HTTPException(409, "Only active or expired memberships can be extended")
    cur = date.fromisoformat(ms["expires_on"]) if ms["expires_on"] else today_ist()
    new = max(cur, today_ist()) + timedelta(days=body.days)
    db.table("memberships").update({"expires_on": str(new), "status": "active", "updated_at": now_iso()}).eq("id", mid).execute()
    audit(g, uid, "membership.extended", mid, {"days": body.days, "new_expiry": str(new)})
    return {"expires_on": str(new)}

@router.post("/api/gyms/{g}/memberships/{mid}/record-payment")
def record_payment(g: str, mid: str, req: Request):
    uid = require_admin(req, g)
    p = db.table("payments").select("*").eq("membership_id", mid).eq("gym_id", g).eq("status", "pending").order("created_at", desc=True).limit(1).execute().data
    if not p: raise HTTPException(409, "No pending payment for this membership")
    res = finalize_payment(p[0], None, "offline")
    if not res: raise HTTPException(409, "Payment already processed")
    audit(g, uid, "payment.recorded_offline", mid, {"receipt_no": res["receipt_no"]})
    return res
