from collections import defaultdict
from time import time
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from .db import db
router = APIRouter(); _hits: dict = defaultdict(list)
class DemoRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80); business: str | None = Field(None, max_length=120)
    contact: str = Field(min_length=5, max_length=120); message: str | None = Field(None, max_length=1000); consent: bool
@router.post("/api/demo-requests", status_code=201)
def create(d: DemoRequest, req: Request):
    now = time(); k = req.client.host; _hits[k] = [t for t in _hits[k] if now - t < 600]
    if len(_hits[k]) >= 3: raise HTTPException(429, "Too many requests")
    _hits[k].append(now)
    if not d.consent: raise HTTPException(422, "Consent is required so we can contact you")
    db.table("demo_requests").insert(d.model_dump()).execute(); return {"ok": True}
