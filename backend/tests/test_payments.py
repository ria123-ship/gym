import hashlib, hmac
from datetime import date
from app.payments import *

def sig(b, s): return hmac.new(s.encode(), b, hashlib.sha256).hexdigest()
def test_valid_signature(): assert verify_signature(b'{"a":1}', sig(b'{"a":1}', "sec"), "sec")
def test_tampered_body(): assert not verify_signature(b'{"a":2}', sig(b'{"a":1}', "sec"), "sec")
def test_wrong_secret(): assert not verify_signature(b"x", sig(b"x", "bad"), "sec")
def test_missing_signature_or_secret(): assert not verify_signature(b"x", None, "sec") and not verify_signature(b"x", "a", "")
def test_expiry(): assert compute_expiry(date(2026, 12, 5), 30) == date(2027, 1, 4)
def test_expiry_year(): assert compute_expiry(date(2026, 12, 5), 365) == date(2027, 12, 5)
def test_amount_match(): assert amount_matches({"amount": 1000, "currency": "INR"}, 1000)
def test_amount_mismatch(): assert not amount_matches({"amount": 999, "currency": "INR"}, 1000)
def test_currency_mismatch(): assert not amount_matches({"amount": 1000, "currency": "USD"}, 1000)
def test_card_codes_unique(): assert len({new_card_code() for _ in range(50)}) == 50
