import { useEffect, useState } from "react";
import { supabase } from "./api";
import AuthBox from "./AuthBox";
export default function Account() {
  const [sess, setSess] = useState<any>(undefined); const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSess(data.session)); const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setSess(s)); return () => l.subscription.unsubscribe(); }, []);
  useEffect(() => { if (sess) supabase.from("members").select("member_code,full_name,gyms(name),memberships(status,starts_on,expires_on,card_code,membership_plans(name))").then(({ data }) => setRows(data ?? [])); }, [sess]);
  if (sess === undefined) return <p className="p-8">Loading…</p>;
  if (!sess) return <div className="p-6"><AuthBox /></div>;
  return (<main className="mx-auto max-w-2xl p-4"><div className="flex justify-between"><h1 className="text-2xl font-bold">My membership</h1>
    <button className="text-sm underline" onClick={() => supabase.auth.signOut()}>Sign out</button></div><p className="text-sm text-neutral-400">{sess.user.email}</p>
    {!rows.length && <p className="mt-6 text-neutral-400">No membership yet. <a className="underline" href="/">Join a gym</a></p>}
    {rows.map(m => (m.memberships ?? []).map((s: any, i: number) => <div key={m.member_code + i} className="mt-4 rounded border border-neutral-800 bg-neutral-900 p-4">
      <p className="text-sm text-neutral-400">{m.gyms?.name}</p><p className="text-lg font-semibold">{m.full_name} · {m.member_code}</p>
      <p>{s.membership_plans?.name}: <b className={s.status === "active" ? "text-green-400" : ""}>{s.status}</b></p>
      {s.expires_on && <p className="text-sm">Valid {s.starts_on} to {s.expires_on}</p>}
      {s.card_code && <a className="text-green-400 underline" href={`/card/${s.card_code}`}>Open digital card</a>}</div>))}</main>);
}
