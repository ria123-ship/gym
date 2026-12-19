import { useCallback, useEffect, useState } from "react";
import { supabase } from "./api";
const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const btn = "rounded bg-green-400 px-3 py-1 text-sm font-semibold text-black";

function nextRun(cron: string) { // "m h * * *" in IST
  const [m, h] = cron.split(" ").map(Number); const now = Date.now(), off = 5.5 * 3600e3, d = new Date(now + off);
  let t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m) - off; if (t <= now) t += 864e5;
  return new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) + " IST";
}
export default function Automation({ g }: { g: string }) {
  const [wf, setWf] = useState<any[]>([]); const [runs, setRuns] = useState<any[]>([]); const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const [w, r] = await Promise.all([supabase.from("automation_workflows").select("*").eq("gym_id", g).order("code"),
      supabase.from("automation_runs").select("*, automation_workflows(name)").eq("gym_id", g).order("started_at", { ascending: false }).limit(30)]);
    setWf(w.data ?? []); setRuns(r.data ?? []);
  }, [g]);
  useEffect(() => { load(); }, [load]);
  async function call(path: string) {
    setMsg("Running…"); const { data: { session } } = await supabase.auth.getSession();
    const r = await fetch(API + path, { method: "POST", headers: { Authorization: `Bearer ${session?.access_token}` } });
    const j = await r.json().catch(() => ({})); setMsg(r.ok ? `Result: ${j.status}` : j.detail ?? "Failed"); load();
  }
  const last = (id: string) => runs.find(r => r.workflow_id === id);
  return (<div>
    <div className="mb-4 grid grid-cols-3 gap-3">{[["Succeeded", "succeeded", "text-green-400"], ["Partial", "partial", "text-yellow-400"], ["Failed", "failed", "text-red-400"]].map(([l, k, c]) =>
      <div key={k} className="rounded-lg border border-neutral-800 bg-neutral-900 p-3"><p className="text-xs text-neutral-400">{l} (last 30 runs)</p><p className={`text-2xl font-bold ${c}`}>{runs.filter(r => r.status === k).length}</p></div>)}</div>
    {msg && <p role="status" className="mb-3">{msg}</p>}
    {!wf.length && <p className="mb-3 text-neutral-400">No workflows initialised yet. Use "Run now" on a workflow below once, or start the backend.</p>}
    <table className="mb-8 w-full text-left text-sm"><thead className="text-neutral-400"><tr><th>Workflow</th><th>Enabled</th><th>Last run</th><th>Next scheduled</th><th></th></tr></thead><tbody>
      {wf.map(w => <tr key={w.id} className="border-t border-neutral-800"><td>{w.code}: {w.name}</td>
        <td><input type="checkbox" checked={w.is_enabled} onChange={async e => { await supabase.from("automation_workflows").update({ is_enabled: e.target.checked }).eq("id", w.id); load(); }} /></td>
        <td>{last(w.id) ? `${last(w.id).status} (${new Date(last(w.id).started_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })})` : "never"}</td>
        <td>{w.is_enabled ? nextRun(w.schedule_cron) : "disabled"}</td>
        <td><button className={btn} onClick={() => call(`/api/gyms/${g}/automation/${w.code}/run`)}>Run now</button></td></tr>)}</tbody></table>
    <div className="mb-2 flex gap-2">{["E", "G", "H"].filter(c => !wf.some(w => w.code === c)).map(c => <button key={c} className={btn} onClick={() => call(`/api/gyms/${g}/automation/${c}/run`)}>Initialise & run {c}</button>)}</div>
    <h3 className="mb-2 text-lg font-semibold">Execution history</h3>
    {runs.map(r => <div key={r.id} className="border-t border-neutral-800 py-2 text-sm">
      <p><b>{r.automation_workflows?.name}</b> · <span className={r.status === "succeeded" ? "text-green-400" : r.status === "running" ? "" : "text-red-400"}>{r.status}</span> · retries {r.retry_count} · {new Date(r.started_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
      <p className="text-neutral-400">{(r.actions ?? []).filter((a: any) => a.ok).length} succeeded, {(r.actions ?? []).filter((a: any) => !a.ok).length} failed{r.error ? ` · error: ${r.error}` : ""}</p>
      {["failed", "partial"].includes(r.status) && <button className={btn} onClick={() => call(`/api/gyms/${g}/automation/runs/${r.id}/retry`)}>Retry</button>}</div>)}
    {!runs.length && <p className="text-neutral-400">No executions yet.</p>}</div>);
}
