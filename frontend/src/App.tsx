import { FormEvent, useEffect, useState } from "react";
import { supabase, post, inr } from "./api";
import Pay from "./Pay"; import AuthBox from "./AuthBox"; import Assistant from "./Assistant";

const SLUG = new URLSearchParams(location.search).get("gym") ?? "demo-fitness-studio";
type Plan = { id: string; name: string; duration_days: number; price_paise: number; discount_paise: number; terms: string };

export default function App() {
  const [gym, setGym] = useState<any>(null); const [plans, setPlans] = useState<Plan[]>([]);
  const [trainers, setTrainers] = useState<any[]>([]); const [kb, setKb] = useState<any[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null); const [err, setErr] = useState("");
  useEffect(() => { (async () => {
    const { data: g, error } = await supabase.from("gyms").select("*").eq("slug", SLUG).maybeSingle();
    if (error || !g) return setErr("Gym not found or database not connected.");
    setGym(g);
    const [p, t, k] = await Promise.all([
      supabase.from("membership_plans").select("*").eq("gym_id", g.id).order("price_paise"),
      supabase.from("trainers").select("*").eq("gym_id", g.id),
      supabase.from("knowledge_base").select("*").eq("gym_id", g.id)]);
    setPlans(p.data ?? []); setTrainers(t.data ?? []); setKb(k.data ?? []);
  })(); }, []);
  if (err) return <p className="p-8 text-red-400">{err}</p>;
  if (!gym) return <p className="p-8">Loading…</p>;
  return (<main className="mx-auto max-w-5xl px-4 pb-20">
    <header className="-mx-4 mb-4 rounded-b-3xl bg-gradient-to-br from-green-500/30 via-neutral-900 to-neutral-950 px-6 py-20">
      <p className="text-sm uppercase tracking-widest text-green-400">Train smarter</p>
      <h1 className="mt-2 text-4xl font-extrabold sm:text-6xl">{gym.name}</h1>
      <p className="mt-3 max-w-xl text-neutral-300">Explore plans, ask our assistant and join online in minutes.</p>
      {gym.is_demo && <p className="mt-3 inline-block rounded bg-yellow-400 px-2 py-1 text-xs font-semibold text-black">DEMONSTRATION GYM: fictional data</p>}
      <div className="mt-6 flex flex-wrap gap-3"><a href="#join" className="rounded bg-green-400 px-5 py-3 font-semibold text-black">Join now</a>
        <a href="#plans" className="rounded border border-neutral-600 px-5 py-3">View plans</a><a href="/account" className="rounded border border-neutral-600 px-5 py-3">My account</a></div></header>
    <Section title="Membership plans" id="plans"><div className="grid gap-4 sm:grid-cols-3">{plans.map(p => (
      <div key={p.id} className="rounded-lg border border-neutral-800 bg-neutral-900 p-5">
        <h3 className="font-semibold">{p.name}</h3><p className="text-3xl font-bold text-green-400">{inr(p.price_paise - p.discount_paise)}</p>
        {p.discount_paise > 0 && <p className="text-sm text-neutral-400 line-through">{inr(p.price_paise)}</p>}
        <p className="text-sm text-neutral-400">{p.duration_days} days</p>
        <button onClick={() => { setPlan(p); location.hash = "join"; }} className="mt-4 w-full rounded bg-green-400 py-2 font-semibold text-black">Select</button></div>))}</div></Section>
    <Section title="Timings"><ul>{Object.entries(gym.timings ?? {}).map(([k, v]) => <li key={k}>{k}: {String(v)}</li>)}</ul></Section>
    <Section title="Facilities"><p>{(gym.facilities ?? []).join(" · ")}</p></Section>
    <Section title="Trainers">{trainers.map(t => <p key={t.id}><b>{t.name}</b>: {t.bio}</p>)}</Section>
    <Section title="FAQ">{kb.map(k => <details key={k.id} className="border-b border-neutral-800 py-2"><summary>{k.topic}</summary><p className="pt-2 text-neutral-300">{k.content}</p></details>)}</Section>
    <Section title="Join" id="join"><Register plan={plan} plans={plans} onPick={setPlan} /></Section>
    <Section title="Ask us a question"><Enquiry /></Section>
    <Assistant slug={SLUG} />
  </main>);
}
const Section = ({ title, id, children }: any) => <section id={id} className="border-t border-neutral-800 py-10"><h2 className="mb-4 text-2xl font-semibold">{title}</h2>{children}</section>;
const inp = "w-full rounded border border-neutral-700 bg-neutral-900 p-2";

function Register({ plan, plans, onPick }: { plan: Plan | null; plans: Plan[]; onPick: (p: Plan) => void }) {
  const [f, setF] = useState({ full_name: "", phone: "", accept_terms: false, consent_email: false });
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [done, setDone] = useState<any>(null);
  const [sess, setSess] = useState<any>(undefined);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSess(data.session)); const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setSess(s)); return () => l.subscription.unsubscribe(); }, []);
  async function submit(e: FormEvent) { e.preventDefault(); setMsg("");
    if (!plan) return setMsg("Please select a plan.");
    setBusy(true);
    try { setDone(await post("/api/register", { gym_slug: SLUG, plan_id: plan.id, ...f })); } catch (x: any) { setMsg(x.message); } finally { setBusy(false); } }
  if (done) return <Pay done={done} />;
  if (sess === undefined) return <p>Loading…</p>;
  if (!sess) return <AuthBox />;
  return (<form onSubmit={submit} className="grid max-w-md gap-3">
    <label>Plan<select className={inp} value={plan?.id ?? ""} onChange={e => onPick(plans.find(p => p.id === e.target.value)!)}>
      <option value="">Choose…</option>{plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label>Full name<input required minLength={2} className={inp} value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} /></label>
    <p className="text-sm text-neutral-400">Signed in as {sess.user.email}</p>
    <label>Mobile (10 digits)<input required pattern="\+?[0-9]{10,13}" className={inp} value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></label>
    {plan?.terms && <p className="text-sm text-neutral-400">Terms: {plan.terms}</p>}
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={f.accept_terms} onChange={e => setF({ ...f, accept_terms: e.target.checked })} />I accept the membership terms and privacy information.</label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={f.consent_email} onChange={e => setF({ ...f, consent_email: e.target.checked })} />Email me renewal reminders (optional).</label>
    {msg && <p role="alert" className="text-red-400">{msg}</p>}
    <button disabled={busy || !f.accept_terms} className="rounded bg-green-400 py-2 font-semibold text-black disabled:opacity-50">{busy ? "Submitting…" : "Register"}</button></form>);
}
function Enquiry() {
  const [f, setF] = useState({ name: "", contact: "", message: "", consent: false }); const [msg, setMsg] = useState("");
  async function submit(e: FormEvent) { e.preventDefault(); try { await post("/api/enquiries", { gym_slug: SLUG, ...f }); setMsg("Thanks! The gym will contact you."); } catch (x: any) { setMsg(x.message); } }
  return (<form onSubmit={submit} className="grid max-w-md gap-3">
    <input required placeholder="Name" className={inp} onChange={e => setF({ ...f, name: e.target.value })} />
    <input required placeholder="Phone or email" className={inp} onChange={e => setF({ ...f, contact: e.target.value })} />
    <textarea placeholder="Your question" className={inp} onChange={e => setF({ ...f, message: e.target.value })} />
    <label className="flex gap-2 text-sm"><input type="checkbox" onChange={e => setF({ ...f, consent: e.target.checked })} />I agree to be contacted about this enquiry.</label>
    {msg && <p role="status">{msg}</p>}<button className="rounded bg-green-400 py-2 font-semibold text-black">Send</button></form>);
}
