import os
import httpx

def is_authorized(to: str) -> bool:
    """Safety: emails go only to EMAIL_ALLOWLIST addresses unless EMAIL_ALLOW_ALL=true."""
    if os.getenv("EMAIL_ALLOW_ALL", "false").lower() == "true": return True
    allow = {a.strip().lower() for a in os.getenv("EMAIL_ALLOWLIST", "").split(",") if a.strip()}
    return to.strip().lower() in allow

def deliver(to, subject, html):
    if not is_authorized(to): return False, "Recipient not in authorized test list (EMAIL_ALLOWLIST)"
    key = os.getenv("RESEND_API_KEY")
    if not key: return False, "Email provider not configured"
    try:
        r = httpx.post("https://api.resend.com/emails", timeout=15, headers={"Authorization": f"Bearer {key}"},
                       json={"from": os.getenv("EMAIL_FROM"), "to": [to], "subject": subject, "html": html})
        return (r.status_code < 300), (None if r.status_code < 300 else f"Resend HTTP {r.status_code}")
    except Exception as e: return False, str(e)[:150]
