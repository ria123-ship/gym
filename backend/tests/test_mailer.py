from app import mailer
def test_denied_by_default(monkeypatch):
    monkeypatch.delenv("EMAIL_ALLOWLIST", raising=False); monkeypatch.delenv("EMAIL_ALLOW_ALL", raising=False)
    assert not mailer.is_authorized("a@b.com")
def test_allowlist_case_insensitive(monkeypatch):
    monkeypatch.setenv("EMAIL_ALLOWLIST", "Me@x.com, y@z.com")
    assert mailer.is_authorized("me@X.com") and not mailer.is_authorized("other@x.com")
def test_deliver_blocks_unauthorized(monkeypatch):
    monkeypatch.setenv("RESEND_API_KEY", "k"); monkeypatch.delenv("EMAIL_ALLOWLIST", raising=False); monkeypatch.delenv("EMAIL_ALLOW_ALL", raising=False)
    ok, err = mailer.deliver("a@b.com", "s", "h"); assert not ok and "authorized" in err
def test_allow_all_still_needs_provider(monkeypatch):
    monkeypatch.setenv("EMAIL_ALLOW_ALL", "true"); monkeypatch.delenv("RESEND_API_KEY", raising=False)
    assert mailer.deliver("a@b.com", "s", "h") == (False, "Email provider not configured")
