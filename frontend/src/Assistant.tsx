import { useEffect, useState } from "react";
import { post } from "./api";
const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
type M = { role: "user" | "assistant"; text: string; action?: string | null; unanswered?: boolean };

export default function Assistant({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false); const [on, setOn] = useState<boolean | null>(null);
  const [msgs, setMsgs] = useState<M[]>([]); const [text, setText] = useState(""); const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", contact: "", consent: false }); const [showForm, setShowForm] = useState(false); const [note, setNote] = useState("");
  useEffect(() => { fetch(`${API}/api/assistant/status`).then(r => r.json()).then(j => setOn(j.configured)).catch(() => setOn(false)); }, []);
  async function send() {
    const q = text.trim(); if (!q || busy) return; setText(""); setBusy(true); setNote("");
    const history = msgs.slice(-6).map(m => ({ role: m.role, text: m.text }));
    setMsgs(m => [...m, { role: "user", text: q }]);
    try { const r = await post("/api/assistant", { gym_slug: slug, message: q, history });
      setMsgs(m => [...m, { role: "assistant", text: r.answer, action: r.action, unanswered: !r.answered }]);
      if (!r.answered) setShowForm(true);
    } catch (e: any) { setMsgs(m => [...m, { role: "assistant", text: e.message }]); } finally { setBusy(false); }
  }
  async function submitEnquiry() {
    const last = [...msgs].reverse().find(m => m.role === "user")?.text;
    try { await post("/api/enquiries", { gym_slug: slug, ...form, message: last, source: "assistant" }); setShowForm(false); setNote("Thanks, the gym team will contact you."); }
    catch (e: any) { setNote(e.message); }
  }
  const go = (a: string) => { if (a === "plans") location.hash = "plans"; if (a === "register") location.hash = "join"; if (a === "enquiry") setShowForm(true); };
  return (<div className="fixed bottom-4 right-4 z-50">
    {open && <div className="mb-2 flex h-[28rem] w-80 flex-col rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-sm">
      <p className="mb-2 font-semibold">Gym assistant {on === false && <span className="font-normal text-yellow-400">(not configured)</span>}</p>
      <p className="mb-2 text-xs text-neutral-400">AI answers come from the gym's published information. Chats are not stored.</p>
      <div className="flex-1 space-y-2 overflow-y-auto" aria-live="polite">{msgs.map((m, i) => <div key={i} className={m.role === "user" ? "text-right" : ""}>
        <span className={`inline-block rounded px-2 py-1 ${m.role === "user" ? "bg-green-400 text-black" : "bg-neutral-800"}`}>{m.text}</span>
        {m.action && m.action !== "enquiry" && <button onClick={() => go(m.action!)} className="ml-2 underline">{m.action === "plans" ? "See plans" : "Join now"}</button>}</div>)}
        {showForm && <div className="space-y-1 rounded border border-neutral-700 p-2"><p>Leave your contact and the team will reply:</p>
          <input placeholder="Name" className="w-full rounded bg-neutral-800 p-1" onChange={e => setForm({ ...form, name: e.target.value })} />
          <input placeholder="Phone or email" className="w-full rounded bg-neutral-800 p-1" onChange={e => setForm({ ...form, contact: e.target.value })} />
          <label className="flex gap-1 text-xs"><input type="checkbox" onChange={e => setForm({ ...form, consent: e.target.checked })} />I agree to be contacted about this question.</label>
          <button disabled={!form.consent || form.name.length < 2 || form.contact.length < 5} onClick={submitEnquiry} className="rounded bg-green-400 px-2 py-1 font-semibold text-black disabled:opacity-50">Send</button></div>}
        {note && <p role="status">{note}</p>}</div>
      <div className="mt-2 flex gap-1"><input value={text} maxLength={500} onKeyDown={e => e.key === "Enter" && send()} onChange={e => setText(e.target.value)} placeholder="Ask in English, Hindi or Hinglish" className="flex-1 rounded bg-neutral-800 p-2" />
        <button onClick={send} disabled={busy || on === false} className="rounded bg-green-400 px-3 font-semibold text-black disabled:opacity-50">{busy ? "…" : "Send"}</button></div></div>}
    <button onClick={() => setOpen(!open)} className="rounded-full bg-green-400 px-4 py-3 font-semibold text-black shadow-lg">{open ? "Close" : "Ask us"}</button></div>);
}
