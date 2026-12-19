import os
from datetime import datetime, time, timedelta
import httpx
from .db import db
from .mailer import deliver
from .logic import REMINDER_DAYS, run_status
from .payments import IST, today_ist

WORKFLOWS = {"E": ("Membership renewal reminders", "0 9 * * *"),
             "G": ("Expired membership handling", "10 0 * * *"),
             "H": ("Daily business report", "0 20 * * *")}

def ensure_workflows(g):
    db.table("automation_workflows").upsert([{"gym_id": g, "code": c, "name": n, "schedule_cron": s} for c, (n, s) in WORKFLOWS.items()],
                                            on_conflict="gym_id,code", ignore_duplicates=True).execute()

def notify_once(g, member_id, to, subject, html, key):
    ex = db.table("notifications").select("status").eq("gym_id", g).eq("dedupe_key", key).limit(1).execute().data
    if ex and ex[0]["status"] == "sent": return {"action": key, "ok": True, "note": "already sent, duplicate prevented"}
    ok, err = deliver(to, subject, html)
    db.table("notifications").upsert({"gym_id": g, "member_id": member_id, "channel": "email", "template": subject, "dedupe_key": key,
        "status": "sent" if ok else "failed", "error": err, "sent_at": datetime.utcnow().isoformat() if ok else None}, on_conflict="gym_id,dedupe_key").execute()
    return {"action": key, "ok": ok, "error": err}

def job_E(g):
    out, today = [], today_ist()
    for n in REMINDER_DAYS:
        rows = db.table("memberships").select("id,member_id,expires_on,members(full_name,email,consent_email)").eq("gym_id", g) \
            .eq("status", "active").eq("expires_on", str(today + timedelta(days=n))).execute().data
        for m in rows:
            if not m["members"]["consent_email"]: out.append({"action": f"renewal:{m['id']}:{n}d", "ok": True, "note": "skipped: no email consent"}); continue
            out.append(notify_once(g, m["member_id"], m["members"]["email"], f"Your membership expires in {n} day(s)",
                f"<p>Hi {m['members']['full_name']}, your membership expires on {m['expires_on']}. Please renew at the gym website.</p>", f"renewal:{m['id']}:{n}d"))
    return out or [{"action": "scan", "ok": True, "note": "no memberships due"}]

def job_G(g):
    out = []
    rows = db.table("memberships").select("id,member_id,expires_on,members(full_name,email,consent_email)").eq("gym_id", g) \
        .eq("status", "active").lt("expires_on", str(today_ist())).execute().data
    for m in rows:
        db.table("memberships").update({"status": "expired"}).eq("id", m["id"]).execute()
        out.append({"action": f"expire:{m['id']}", "ok": True})
        if m["members"]["consent_email"]:
            out.append(notify_once(g, m["member_id"], m["members"]["email"], "Your membership has expired",
                f"<p>Hi {m['members']['full_name']}, your membership expired on {m['expires_on']}. Renew any time on the gym website.</p>", f"expired:{m['id']}"))
    return out or [{"action": "scan", "ok": True, "note": "nothing expired"}]

def job_H(g):
    today = today_ist(); start = datetime.combine(today, time.min, IST).isoformat()
    cnt = lambda t, **f: (lambda q: q.execute().count)(db.table(t).select("id", count="exact").eq("gym_id", g))
    q = lambda t: db.table(t).select("id", count="exact").eq("gym_id", g)
    enq = q("enquiries").gte("created_at", start).execute().count
    trials = q("trial_bookings").gte("created_at", start).execute().count
    mem = q("members").gte("created_at", start).execute().count
    paid = db.table("payments").select("amount_paise").eq("gym_id", g).eq("status", "paid").gte("verified_at", start).execute().data
    pend = q("payments").eq("status", "pending").execute().count
    due = q("memberships").eq("status", "active").gte("expires_on", str(today)).lte("expires_on", str(today + timedelta(days=7))).execute().count
    fails = q("automation_runs").in_("status", ["failed", "partial"]).gte("started_at", (datetime.now(IST) - timedelta(hours=24)).isoformat()).execute().count
    gym = db.table("gyms").select("name,contact_email").eq("id", g).single().execute().data
    if not gym["contact_email"]: return [{"action": "send_report", "ok": False, "error": "Gym has no contact email"}]
    html = (f"<h3>{gym['name']}: daily summary {today}</h3><ul><li>New enquiries: {enq}</li><li>Trial bookings: {trials}</li><li>New registrations: {mem}</li>"
            f"<li>Payments received: INR {sum(p['amount_paise'] for p in paid)/100:.0f}</li><li>Pending payments: {pend}</li>"
            f"<li>Renewals due in 7 days: {due}</li><li>Automation failures (24h): {fails}</li></ul>")
    ok, err = deliver(gym["contact_email"], f"Daily report {today}", html)
    return [{"action": "send_report", "ok": ok, "error": err}]

JOBS = {"E": job_E, "G": job_G, "H": job_H}

def run_workflow(g, code):
    ensure_workflows(g)
    wf = db.table("automation_workflows").select("*").eq("gym_id", g).eq("code", code).single().execute().data
    if not wf["is_enabled"]: return {"status": "disabled"}
    run = db.table("automation_runs").insert({"gym_id": g, "workflow_id": wf["id"], "status": "running"}).execute().data[0]
    try: actions = JOBS[code](g); status = run_status(actions); err = next((a.get("error") for a in actions if not a.get("ok")), None)
    except Exception as e: actions, status, err = [], "failed", str(e)[:300]
    db.table("automation_runs").update({"status": status, "actions": actions, "error": err, "finished_at": datetime.utcnow().isoformat()}).eq("id", run["id"]).execute()
    return {"status": status, "run_id": run["id"]}
