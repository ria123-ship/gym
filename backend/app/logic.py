REMINDER_DAYS = (7, 3, 1)
def run_status(actions: list[dict]) -> str:
    """A run is 'succeeded' only if every recorded action actually succeeded."""
    bad = [a for a in actions if not a.get("ok")]
    if not bad: return "succeeded"
    return "failed" if len(bad) == len(actions) else "partial"
