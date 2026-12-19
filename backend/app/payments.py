"""Pure helpers (no network/DB) so they can be unit-tested."""
import hashlib, hmac, secrets
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")
def today_ist() -> date: return datetime.now(IST).date()

def verify_signature(raw_body: bytes, signature: str | None, secret: str) -> bool:
    if not signature or not secret: return False
    expected = hmac.new(secret.encode(), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)

def compute_expiry(start: date, duration_days: int) -> date:
    return start + timedelta(days=duration_days)

def amount_matches(entity: dict, expected_paise: int) -> bool:
    return entity.get("amount") == expected_paise and entity.get("currency") == "INR"

def new_card_code() -> str: return secrets.token_urlsafe(12)
def receipt_no(d: date, payment_id: str) -> str: return f"RCPT-{d:%Y%m%d}-{payment_id[:8].upper()}"

def now_iso() -> str:
    from datetime import timezone
    return datetime.now(timezone.utc).isoformat()
