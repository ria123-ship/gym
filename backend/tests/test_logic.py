from app.logic import run_status, REMINDER_DAYS
def test_days(): assert REMINDER_DAYS == (7, 3, 1)
def test_empty_is_success(): assert run_status([]) == "succeeded"
def test_all_ok(): assert run_status([{"ok": True}, {"ok": True}]) == "succeeded"
def test_partial(): assert run_status([{"ok": True}, {"ok": False}]) == "partial"
def test_all_failed(): assert run_status([{"ok": False}]) == "failed"
