"""Creates a confirmed owner login for the demo gym. Run from backend/: python ../scripts/create_demo_owner.py
Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DEMO_OWNER_EMAIL, DEMO_OWNER_PASSWORD in the environment."""
import os, sys
sys.path.insert(0, os.getcwd())
from app.db import db
GYM = "00000000-0000-0000-0000-00000000d001"
u = db.auth.admin.create_user({"email": os.environ["DEMO_OWNER_EMAIL"], "password": os.environ["DEMO_OWNER_PASSWORD"], "email_confirm": True}).user
db.table("profiles").upsert({"id": u.id, "full_name": "Demo Owner"}, on_conflict="id").execute()
db.table("gym_staff").upsert({"gym_id": GYM, "user_id": u.id, "role": "owner"}, on_conflict="gym_id,user_id").execute()
print("Demo owner created:", os.environ["DEMO_OWNER_EMAIL"])
