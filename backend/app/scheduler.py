import os
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from .db import db
from .jobs import WORKFLOWS, run_workflow
from .payments import IST

def run_all(code):
    gyms = db.table("gyms").select("id,is_demo").eq("status", "active").execute().data
    out = []
    for g in gyms:
        if g["is_demo"] and os.getenv("SCHEDULE_DEMO") != "true": continue  # demo gym: manual triggers only
        try: out.append(run_workflow(g["id"], code))
        except Exception as e: out.append({"status": "error", "error": str(e)[:100]})
    return out

def start():
    s = BackgroundScheduler(timezone=IST)
    for code, (_, cron) in WORKFLOWS.items(): s.add_job(run_all, CronTrigger.from_crontab(cron, timezone=IST), args=[code])
    s.start()
