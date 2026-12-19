import { FormEvent, useCallback, useEffect, useState } from "react";
import { supabase, inr, post } from "./api";
import Automation from "./Automation"; import Analytics from "./Analytics";

const inp = "rounded border border-neutral-700 bg-neutral-900 p-2";
const btn = "rounded bg-green-400 px-3 py-1 font-semibold text-black";
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d: string, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

export default function Dashboard() {
  const [gymId, setGymId] = useState<string | null>(null); const [gymName, setGymName] = useState(""); const [demo, setDemo] = useState(false);
  const [authed, setAuthed] = useState<boolean | null>(null); const [tab, setTab] = useState("Overview"); const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return setAuthed(false);
    const { data } = await supabase.from("gym_staff").select("gym_id, gyms(name,is_demo)").eq("user_id", user.id).limit(1);
    if (!data?.length) { setAuthed(true); return setErr("This account is not staff of any gym."); }
    setGymId(data[0].gym_id); setGymName((data[0] as any).gyms?.name ?? ""); setDemo(!!(data[0] as any).gyms?.is_demo); setAuthed(true);
  }, []);
  useEffect(() => { load(); }, [load]);
  if (authed === null) return <p className="p-8">Loading…</p>;
  if (!authed) return <Login onDone={load} />;
  if (!gymId) return <p className="p-8 text-red-400">{err}</p>;
  const TABS = ["Overview", "Members", "Leads", "Plans", "Analytics", "Automation"];
  return (<div className="min-h-screen md:flex">
    <aside className="border-b border-neutral-800 bg-neutral-900 p-3 md:w-56 md:shrink-0 md:border-b-0 md:border-r">
      <p className="font-bold text-green-400">GymFlow AI</p><p className="mb-3 text-xs text-neutral-400">{gymName}</p>
      <nav className="flex gap-1 overflow-x-auto md:flex-col">{TABS.map(t => <button key={t} onClick={() => setTab(t)} className={`whitespace-nowrap rounded px-3 py-2 text-left ${tab === t ? "bg-green-400 font-semibold text-black" : "hover:bg-neutral-800"}`}>{t}</button>)}</nav>
      <button className="mt-3 text-sm underline" onClick={async () => { await supabase.auth.signOut(); location.reload(); }}>Sign out</button></aside>
    <main className="min-w-0 flex-1 p-4">
      {demo && <p className="mb-3 rounded bg-yellow-400 px-3 py-1 text-sm font-semibold text-black">DEMO ACCOUNT: fictional customers and demo_seed payments</p>}
      <h1 className="mb-4 text-2xl font-bold">{tab}</h1>
      {tab === "Overview" && <Overview g={gymId} />}{tab === "Members" && <Members g={gymId} />}{tab === "Leads" && <Leads g={gymId} />}
      {tab === "Plans" && <Plans g={gymId} />}{tab === "Analytics" && <Analytics g={gymId} />}{tab === "Automation" && <Automation g={gymId} />}</main></div>);
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [msg, setMsg] = useState("");
  async function go(e: FormEvent) { e.preventDefault(); const { error } = await supabase.auth.signInWithPassword({ email, password }); error ? setMsg(error.message) : onDone(); }
  return (<form onSubmit={go} className="mx-auto mt-24 grid max-w-sm gap-3 p-4"><h1 className="text-2xl font-bold">Owner sign in</h1>
    <input required type="email" placeholder="Email" className={inp} onChange={e => setEmail(e.target.value)} />
    <input required type="password" placeholder="Password" className={inp} onChange={e => setPassword(e.target.value)} />
    {msg && <p role="alert" className="text-red-400">{msg}</p>}<button className={btn}>Sign in</button></form>);
}

function Overview({ g }: { g: string }) {
  const [m, setM] = useState<any>(null); const [err, setErr] = useState("");
  useEffect(() => { const load = () => supabase.rpc("gym_overview", { g }).then(({ data, error }) => error ? setErr(error.message) : setM(data)); load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [g]);
  if (err) return <p className="text-red-400">{err}</p>; if (!m) return <p>Loading…</p>;
  const cards: [string, string | number][] = [["Total members", m.total_members], ["Active memberships", m.active_memberships],
    ["Expired memberships", m.expired_memberships], ["Renewals due in 7 days", m.upcoming_renewals], ["Enquiries (30 days)", m.new_enquiries_30d],
    ["Trial bookings (30 days)", m.trial_bookings_30d], ["Revenue this month", inr(m.revenue_this_month_inr * 100)],
    ["Pending payments", `${m.pending_payments_count} (${inr(m.pending_payments_inr * 100)})`],
    ["Lead conversion", m.conversion_rate_pct == null ? "No leads yet" : `${m.conversion_rate_pct}%`]];
  return <div className="grid gap-3 sm:grid-cols-3">{cards.map(([k, v]) => <div key={k} className="rounded-lg border border-neutral-800 bg-neutral-900 p-4"><p className="text-sm text-neutral-400">{k}</p><p className="text-2xl font-bold">{v}</p></div>)}</div>;
}

function Members({ g }: { g: string }) {
  const [rows, setRows] = useState<any[]>([]); const [q, setQ] = useState(""); const [status, setStatus] = useState("all"); const [msg, setMsg] = useState("");
  const reload = useCallback(async () => { const { data } = await supabase.from("members")
    .select("id,member_code,full_name,email,phone,memberships(id,status,starts_on,expires_on,membership_plans(name))").eq("gym_id", g).is("deleted_at", null).order("created_at", { ascending: false }); setRows(data ?? []); }, [g]);
  useEffect(() => { reload(); const t = setInterval(reload, 20000);
    const ch = supabase.channel("m-" + g).on("postgres_changes", { event: "*", schema: "public", table: "members", filter: `gym_id=eq.${g}` }, reload)
      .on("postgres_changes", { event: "*", schema: "public", table: "memberships", filter: `gym_id=eq.${g}` }, reload).subscribe();
    return () => { clearInterval(t); supabase.removeChannel(ch); }; }, [g, reload]);
  const cur = (r: any) => r.memberships?.[0];
  const shown = rows.filter(r => (status === "all" || cur(r)?.status === status) && `${r.full_name} ${r.email} ${r.phone} ${r.member_code}`.toLowerCase().includes(q.toLowerCase()));
  async function act(r: any, path: string, body: object) { setMsg(""); try { await post(`/api/gyms/${g}/memberships/${cur(r).id}/${path}`, body); reload(); } catch (e: any) { setMsg(e.message); } }
  function csv() {
    const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [["Member ID", "Name", "Email", "Phone", "Plan", "Status", "Expires"].join(","), ...shown.map(r => [r.member_code, r.full_name, r.email, r.phone, cur(r)?.membership_plans?.name, cur(r)?.status, cur(r)?.expires_on].map(esc).join(","))];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" })); a.download = "members.csv"; a.click();
  }
  return (<div><p className="mb-2 text-sm text-neutral-400">New registrations appear here automatically.</p>
    <div className="mb-3 flex flex-wrap gap-2"><input placeholder="Search name, email, phone, ID" className={inp} onChange={e => setQ(e.target.value)} />
    <select className={inp} onChange={e => setStatus(e.target.value)}>{["all", "pending", "active", "expired", "cancelled"].map(s => <option key={s}>{s}</option>)}</select>
    <button className={btn} onClick={csv}>Export CSV</button></div>
    {msg && <p role="alert" className="mb-2 text-red-400">{msg}</p>}
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-neutral-400"><th>ID</th><th>Name</th><th>Contact</th><th>Plan</th><th>Status</th><th>Expires</th><th></th></tr></thead><tbody>
      {shown.map(r => <tr key={r.id} className="border-t border-neutral-800"><td className="font-mono">{r.member_code}</td><td>{r.full_name}</td><td>{r.email}<br />{r.phone}</td><td>{cur(r)?.membership_plans?.name ?? "-"}</td>
        <td>{cur(r)?.status ?? "-"}</td><td>{cur(r)?.expires_on ?? "-"}</td>
        <td>{cur(r)?.status === "pending" && <button className={btn} onClick={() => act(r, "record-payment", {})}>Mark paid (offline)</button>}
          {["active", "expired"].includes(cur(r)?.status) && <button className={btn} onClick={() => act(r, "extend", { days: 30 })}>+30 days</button>}</td></tr>)}</tbody></table>
      {!shown.length && <p className="py-4 text-neutral-400">No members found.</p>}</div></div>);
}

function Leads({ g }: { g: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const reload = useCallback(async () => { const { data } = await supabase.from("leads").select("*, enquiries(name,contact,message)").eq("gym_id", g).order("created_at", { ascending: false }); setRows(data ?? []); }, [g]);
  useEffect(() => { reload(); }, [reload]);
  const patch = async (id: string, v: object) => { const { error } = await supabase.from("leads").update({ ...v, updated_at: new Date().toISOString() }).eq("id", id); error ? alert(error.message) : reload(); };
  return (<div className="grid gap-3">{rows.map(l => <div key={l.id} className="rounded border border-neutral-800 bg-neutral-900 p-3">
    <p className="font-semibold">{l.enquiries?.name} · {l.enquiries?.contact} <span className="text-xs text-neutral-400">(source: {l.source})</span></p>
    <p className="text-sm text-neutral-300">{l.enquiries?.message}</p>
    <div className="mt-2 flex flex-wrap gap-2">
      <select className={inp} value={l.status} onChange={e => patch(l.id, { status: e.target.value })}>{["new", "contacted", "interested", "converted", "closed"].map(s => <option key={s}>{s}</option>)}</select>
      <input type="date" className={inp} value={l.follow_up_on ?? ""} onChange={e => patch(l.id, { follow_up_on: e.target.value || null })} />
      <input placeholder="Internal note" className={inp} defaultValue={l.notes ?? ""} onBlur={e => e.target.value !== (l.notes ?? "") && patch(l.id, { notes: e.target.value })} /></div></div>)}
    {!rows.length && <p className="text-neutral-400">No leads yet.</p>}</div>);
}

function Plans({ g }: { g: string }) {
  const [rows, setRows] = useState<any[]>([]); const [f, setF] = useState({ name: "", period: "monthly", duration_days: 30, price: 0, discount: 0, terms: "" }); const [msg, setMsg] = useState("");
  const reload = useCallback(async () => { const { data } = await supabase.from("membership_plans").select("*").eq("gym_id", g).order("price_paise"); setRows(data ?? []); }, [g]);
  useEffect(() => { reload(); }, [reload]);
  async function add(e: FormEvent) { e.preventDefault(); setMsg("");
    const { error } = await supabase.from("membership_plans").insert({ gym_id: g, name: f.name, period: f.period, duration_days: f.duration_days,
      price_paise: Math.round(f.price * 100), discount_paise: Math.round(f.discount * 100), terms: f.terms });
    error ? setMsg(error.message) : reload(); }
  return (<div><form onSubmit={add} className="mb-6 flex flex-wrap items-end gap-2">
    <input required placeholder="Plan name" className={inp} onChange={e => setF({ ...f, name: e.target.value })} />
    <select className={inp} onChange={e => setF({ ...f, period: e.target.value })}>{["monthly", "quarterly", "half_yearly", "annual"].map(s => <option key={s}>{s}</option>)}</select>
    <input required type="number" min={1} placeholder="Days" className={`${inp} w-24`} onChange={e => setF({ ...f, duration_days: +e.target.value })} />
    <input required type="number" min={0} placeholder="Price ₹" className={`${inp} w-28`} onChange={e => setF({ ...f, price: +e.target.value })} />
    <input type="number" min={0} placeholder="Discount ₹" className={`${inp} w-28`} onChange={e => setF({ ...f, discount: +e.target.value })} />
    <input placeholder="Terms" className={inp} onChange={e => setF({ ...f, terms: e.target.value })} /><button className={btn}>Add plan</button></form>
    {msg && <p role="alert" className="mb-2 text-red-400">{msg}</p>}
    {rows.map(p => <div key={p.id} className="flex items-center justify-between border-t border-neutral-800 py-2">
      <span>{p.name} · {p.duration_days} days · {inr(p.price_paise)} (discount {inr(p.discount_paise)})</span>
      <button className={btn} onClick={async () => { await supabase.from("membership_plans").update({ is_active: !p.is_active }).eq("id", p.id); reload(); }}>{p.is_active ? "Deactivate" : "Activate"}</button></div>)}</div>);
}
