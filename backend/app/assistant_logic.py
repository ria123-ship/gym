"""Pure, testable parts of the assistant: input sanitising, context building, reply validation."""
import json
ALLOWED_ACTIONS = {"plans", "register", "enquiry"}
FALLBACK = {"answer": "I don't have that information. I can pass your question to the gym team.", "answered": False, "action": "enquiry"}

def sanitize(text: str, limit: int = 500) -> str:
    # strip angle brackets so user text cannot close our <facts>/<user_message> delimiters
    return " ".join(str(text).replace("<", " ").replace(">", " ").split())[:limit]

def build_facts(gym: dict, plans: list[dict], kb: list[dict], limit: int = 6000) -> str:
    lines = [f"Gym: {gym.get('name')}", f"Timings: {json.dumps(gym.get('timings') or {}, ensure_ascii=False)}",
             f"Facilities: {', '.join(gym.get('facilities') or [])}"]
    for p in plans:
        lines.append(f"Plan {p['name']}: INR {(p['price_paise']-p['discount_paise'])/100:.0f} for {p['duration_days']} days"
                     + (f" (discount applied, list price INR {p['price_paise']/100:.0f})" if p['discount_paise'] else "") + (f". Terms: {p['terms']}" if p.get("terms") else ""))
    for k in kb: lines.append(f"{k['topic']}: {k['content']}")
    return sanitize("\n".join(lines), limit) if False else "\n".join(lines).replace("<", " ").replace(">", " ")[:limit]

def validate_reply(raw) -> dict:
    """Never trust model output: enforce shape, types and whitelisted actions."""
    try:
        obj = raw if isinstance(raw, dict) else json.loads(raw)
        ans, answered, act = obj.get("answer"), obj.get("answered"), obj.get("action")
        if not isinstance(ans, str) or not ans.strip() or not isinstance(answered, bool): return dict(FALLBACK)
        return {"answer": ans.strip()[:1200], "answered": answered, "action": act if act in ALLOWED_ACTIONS else None}
    except Exception:
        return dict(FALLBACK)
