import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabase } from "./api";
const Card = ({ t, children }: any) => <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-4"><h3 className="mb-2 font-semibold">{t}</h3><div className="h-56">{children}</div></div>;
const ax = { stroke: "#a3a3a3", fontSize: 12 };

export default function Analytics({ g }: { g: string }) {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState("");
  useEffect(() => { supabase.rpc("gym_analytics", { g }).then(({ data, error }) => error ? setErr(error.message) : setD(data)); }, [g]);
  if (err) return <p className="text-red-400">{err}</p>; if (!d) return <p>Loading…</p>;
  const status = [{ name: "Active", count: d.active_count }, { name: "Expired", count: d.expired_count }];
  const empty = (arr: any[]) => !arr.length || arr.every(x => !(x.count ?? x.revenue_inr ?? x.new_memberships));
  const chart = (data: any[], body: any) => empty(data) ? <p className="pt-20 text-center text-neutral-400">No data yet</p> : <ResponsiveContainer>{body}</ResponsiveContainer>;
  const grid = <CartesianGrid stroke="#262626" />;
  return (<div><div className="grid gap-4 md:grid-cols-2">
    <Card t="Monthly revenue (INR, verified payments)">{chart(d.monthly, <BarChart data={d.monthly}>{grid}<XAxis dataKey="month" {...ax} /><YAxis {...ax} /><Tooltip /><Bar dataKey="revenue_inr" fill="#4ade80" /></BarChart>)}</Card>
    <Card t="Membership growth (new memberships per month)">{chart(d.monthly, <LineChart data={d.monthly}>{grid}<XAxis dataKey="month" {...ax} /><YAxis allowDecimals={false} {...ax} /><Tooltip /><Line dataKey="new_memberships" stroke="#4ade80" /></LineChart>)}</Card>
    <Card t="Popular plans">{chart(d.plans, <BarChart data={d.plans}>{grid}<XAxis dataKey="plan" {...ax} /><YAxis allowDecimals={false} {...ax} /><Tooltip /><Bar dataKey="count" fill="#4ade80" /></BarChart>)}</Card>
    <Card t="Active vs expired memberships">{chart(status, <BarChart data={status}>{grid}<XAxis dataKey="name" {...ax} /><YAxis allowDecimals={false} {...ax} /><Tooltip /><Bar dataKey="count" fill="#4ade80" /></BarChart>)}</Card>
    <Card t="Leads by status">{chart(d.leads, <BarChart data={d.leads}>{grid}<XAxis dataKey="status" {...ax} /><YAxis allowDecimals={false} {...ax} /><Tooltip /><Bar dataKey="count" fill="#4ade80" /></BarChart>)}</Card>
    <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-4"><h3 className="font-semibold">Renewal rate</h3>
      <p className="text-4xl font-bold text-green-400">{d.renewal_rate_pct == null ? "No data yet" : `${d.renewal_rate_pct}%`}</p>
      <p className="mt-2 text-sm text-neutral-400">Of memberships whose expiry has passed, the share whose member later started another membership.</p></div></div></div>);
}
