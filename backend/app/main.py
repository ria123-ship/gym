import html, os
from typing import Literal
from collections import defaultdict
from time import time
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field
from .db import db
from .jobs import notify_once
from .payments import now_iso
from .webhook import router as webhook_router, create_order

load_dotenv()
app = FastAPI(title="GymFlow API")
app.include_router(webhook_router)
from .owner import router as owner_router
app.include_router(owner_router)
from .demo_requests import router as demo_router
app.include_router(demo_router)
from .assistant import router as assistant_router
app.include_router(assistant_router)
from .automation import router as automation_router
app.include_router(automation_router)
from .scheduler import start as start_scheduler
@app.on_event('startup')
def _startup():
    if os.getenv('ENABLE_SCHEDULER', 'true').lower() == 'true': start_scheduler()
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
                   allow_methods=["POST", "GET"], allow_headers=["*"])

_hits: dict = defaultdict(list)
def rate_limit(req: Request, limit=10, window=60):  # in-memory; use Redis for multi-instance
    k, now = req.client.host, time()
    _hits[k] = [t for t in _hits[k] if now - t < window]
    if len(_hits[k]) >= limit: raise HTTPException(429, "Too many requests")
    _hits[k].append(now)

class Enquiry(BaseModel):
    gym_slug: str; name: str = Field(min_length=2, max_length=80)
    contact: str = Field(min_length=5, max_length=120); message: str | None = Field(None, max_length=1000)
    consent: bool; source: Literal['website', 'assistant'] = 'website'

class Registration(BaseModel):
    gym_slug: str; plan_id: str; full_name: str = Field(min_length=2, max_length=80)
    phone: str = Field(pattern=r"^\+?[0-9]{10,13}$"); accept_terms: bool; consent_email: bool = False

def gym_id(slug: str) -> str:
    r = db.table("gyms").select("id").eq("slug", slug).eq("status", "active").limit(1).execute().data
    if not r: raise HTTPException(404, "Gym not found")
    return r[0]["id"]

@app.get("/health")
def health(): return {"ok": True}

@app.post("/api/enquiries", status_code=201)
def enquiry(e: Enquiry, req: Request):
    rate_limit(req)
    if not e.consent: raise HTTPException(422, "Consent is required to contact you")
    g = gym_id(e.gym_slug)
    enq = db.table("enquiries").insert({"gym_id": g, "name": e.name, "contact": e.contact,
                                        "message": e.message, "consent": True, "source": e.source}).execute().data[0]
    db.table("leads").insert({"gym_id": g, "enquiry_id": enq["id"], "source": e.source}).execute()
    return {"enquiry_id": enq["id"]}

def auth_user(req: Request):
    tok = req.headers.get("authorization", "").removeprefix("Bearer ").strip()
    try: u = db.auth.get_user(tok).user
    except Exception: raise HTTPException(401, "Please sign in to continue")
    if os.getenv("REQUIRE_VERIFIED_EMAIL", "true").lower() == "true" and not getattr(u, "email_confirmed_at", None):
        raise HTTPException(403, "Please verify your email first (check your inbox)")
    return u

@app.post("/api/register", status_code=201)
def register(r: Registration, req: Request):
    rate_limit(req, limit=5)
    if not r.accept_terms: raise HTTPException(422, "You must accept the terms")
    u = auth_user(req); email = u.email.lower(); g = gym_id(r.gym_slug)
    plan = db.table("membership_plans").select("*").eq("id", r.plan_id).eq("gym_id", g).eq("is_active", True).limit(1).execute().data
    if not plan: raise HTTPException(404, "Plan not available")
    plan = plan[0]
    db.table("profiles").upsert({"id": u.id, "full_name": r.full_name, "phone": r.phone}, on_conflict="id").execute()
    mem = db.table("members").select("id,member_code").eq("gym_id", g).eq("email", email).limit(1).execute().data
    if mem:
        member = mem[0]
        if db.table("memberships").select("id").eq("member_id", member["id"]).in_("status", ["pending", "active"]).execute().data:
            raise HTTPException(409, "You already have a pending or active membership")
        db.table("members").update({"user_id": u.id}).eq("id", member["id"]).execute()
    else:
        member = db.table("members").insert({"gym_id": g, "user_id": u.id, "full_name": r.full_name, "email": email, "phone": r.phone,
            "consent_email": r.consent_email, "terms_accepted_at": now_iso()}).execute().data[0]
    ms = db.table("memberships").insert({"gym_id": g, "member_id": member["id"], "plan_id": plan["id"]}).execute().data[0]
    amount = plan["price_paise"] - plan["discount_paise"]
    pay = db.table("payments").insert({"gym_id": g, "membership_id": ms["id"], "amount_paise": amount}).execute().data[0]
    order = create_order(amount, pay["id"])  # None when Razorpay keys are not configured
    if order: db.table("payments").update({"gateway_order_id": order["id"]}).eq("id", pay["id"]).execute()
    notify_once(g, member["id"], email, "Registration received",
        f"<p>Hi {html.escape(r.full_name)}, we received your registration for {html.escape(plan['name'])}. Membership ID: <b>{member['member_code']}</b>. Amount due: INR {amount/100:.0f}. Your membership is pending payment.</p>", f"register:{ms['id']}")
    return {"membership_id": ms["id"], "payment_id": pay["id"], "amount_paise": amount, "member_code": member["member_code"],
            "order_id": order["id"] if order else None, "key_id": os.getenv("RAZORPAY_KEY_ID") if order else None,
            "status": "pending_payment" if order else "payment_not_configured"}
