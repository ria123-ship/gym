from fastapi import APIRouter, HTTPException, Request
from .db import db
from .jobs import JOBS, run_workflow

router = APIRouter()
def require_admin(req: Request, g: str):
    tok = req.headers.get("authorization", "").removeprefix("Bearer ").strip()
    try: uid = db.auth.get_user(tok).user.id
    except Exception: raise HTTPException(401, "Sign in required")
    r = db.table("gym_staff").select("role").eq("gym_id", g).eq("user_id", uid).execute().data
    if not r or r[0]["role"] not in ("owner", "admin"): raise HTTPException(403, "Not allowed")
    return uid

@router.post("/api/gyms/{g}/automation/{code}/run")
def run_now(g: str, code: str, req: Request):
    require_admin(req, g)
    if code not in JOBS: raise HTTPException(404, "Unknown workflow")
    return run_workflow(g, code)

@router.post("/api/gyms/{g}/automation/runs/{rid}/retry")
def retry(g: str, rid: str, req: Request):
    require_admin(req, g)
    old = db.table("automation_runs").select("*, automation_workflows(code)").eq("id", rid).eq("gym_id", g).single().execute().data
    if old["status"] not in ("failed", "partial"): raise HTTPException(409, "Only failed runs can be retried")
    res = run_workflow(g, old["automation_workflows"]["code"])
    db.table("automation_runs").update({"retry_count": old["retry_count"] + 1}).eq("id", rid).execute()
    return res

import os, hmac
from fastapi import Header
@router.post("/api/cron/{code}")
def cron(code: str, x_cron_secret: str | None = Header(None)):
    secret = os.getenv("CRON_SECRET", "")
    if not secret or not x_cron_secret or not hmac.compare_digest(secret, x_cron_secret): raise HTTPException(401, "Unauthorized")
    if code not in JOBS: raise HTTPException(404, "Unknown workflow")
    from .scheduler import run_all
    return {"results": run_all(code)}
