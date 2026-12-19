import { useEffect, useState } from "react";
const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
export default function Card() {
  const [c, setC] = useState<any>(null); const [err, setErr] = useState("");
  useEffect(() => { fetch(`${API}/api/card/${location.pathname.split("/")[2]}`).then(r => r.ok ? r.json() : Promise.reject()).then(setC).catch(() => setErr("Card not found")); }, []);
  if (err) return <p className="p-8 text-red-400">{err}</p>; if (!c) return <p className="p-8">Loading…</p>;
  return (<div className="grid min-h-screen place-items-center p-4"><div className="w-full max-w-sm rounded-2xl border border-green-400 bg-neutral-900 p-6">
    <p className="text-sm text-neutral-400">{c.gym}</p><p className="mt-6 text-2xl font-bold">{c.name}</p>
    <p className="text-green-400">{c.plan}</p><p className="mt-4 text-sm">Status: {c.status}</p><p className="text-sm">Valid until: {c.expires_on}</p>
    <button onClick={() => print()} className="mt-6 rounded bg-green-400 px-3 py-1 font-semibold text-black print:hidden">Print / save as PDF</button></div></div>);
}
