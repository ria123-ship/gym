import { FormEvent, useState } from "react";
import { post } from "./api";
const inp = "w-full rounded border border-neutral-700 bg-neutral-900 p-2";
const contact = import.meta.env.VITE_CONTACT_EMAIL as string | undefined;
const S = ({ t, children }: any) => <section className="border-t border-neutral-800 py-10"><h2 className="mb-4 text-2xl font-semibold">{t}</h2>{children}</section>;

export default function Showcase() {
  const [f, setF] = useState({ name: "", business: "", contact: "", message: "", consent: false }); const [msg, setMsg] = useState("");
  async function submit(e: FormEvent) { e.preventDefault(); try { await post("/api/demo-requests", f); setMsg("Thanks! We will get in touch."); } catch (x: any) { setMsg(x.message); } }
  return (<main className="mx-auto max-w-4xl px-4 pb-20">
    <header className="py-16"><p className="text-green-400">Datavero Technologies</p><h1 className="text-4xl font-bold">Datavero GymFlow AI</h1>
      <p className="mt-2 text-xl">Your Gym. Your Customers. On Autopilot.</p><p className="mt-1 text-neutral-400">Automate Operations. Elevate Experiences. Grow Your Business.</p>
      <div className="mt-6 flex gap-3"><a className="rounded bg-green-400 px-5 py-3 font-semibold text-black" href="/?gym=demo-fitness-studio">Try the customer demo</a>
        <a className="rounded border border-neutral-600 px-5 py-3" href="/admin">Owner dashboard demo</a></div></header>
    <S t="Problems gym owners face"><ul className="list-disc pl-5 text-neutral-300"><li>Answering the same fee, timing and trial questions all day.</li><li>Chasing renewals and pending payments by hand.</li><li>Enquiries lost in chats and notebooks.</li><li>No clear view of revenue, renewals and conversions.</li></ul></S>
    <S t="How GymFlow AI helps"><p className="text-neutral-300">One link or QR for customers to explore plans, ask questions, register and pay. The owner gets a dashboard driven by real records, and scheduled workflows handle reminders and reports.</p></S>
    <S t="Customer journey"><ol className="list-decimal pl-5 text-neutral-300"><li>Open the gym link and explore plans</li><li>Ask the AI assistant (English, Hindi, Hinglish)</li><li>Register and accept terms</li><li>Pay online (Razorpay)</li><li>Membership activates only after the payment is verified by the server</li><li>Digital card and confirmation email</li></ol></S>
    <S t="What is available today">
      <p className="mb-2 text-sm text-neutral-400">Honest status: this is an early product. Features below are built but still in testing and pilot preparation.</p>
      <ul className="grid gap-1 text-neutral-300 sm:grid-cols-2"><li>Public gym website and registration</li><li>Verified-payment membership activation (test mode)</li><li>Owner dashboard: members, leads, plans, analytics</li><li>Renewal, expiry and daily-report automations</li><li>Automation monitoring with real run logs</li><li>AI assistant limited to the gym's own information</li></ul>
      <p className="mt-3 text-sm text-neutral-400">In development: trial-slot booking, customer self-service dashboard, WhatsApp, inactive-member engagement.</p></S>
    <S t="Request a demo"><form onSubmit={submit} className="grid max-w-md gap-3">
      <input required placeholder="Your name" className={inp} onChange={e => setF({ ...f, name: e.target.value })} />
      <input placeholder="Gym or business name" className={inp} onChange={e => setF({ ...f, business: e.target.value })} />
      <input required placeholder="Phone or email" className={inp} onChange={e => setF({ ...f, contact: e.target.value })} />
      <textarea placeholder="Anything we should know?" className={inp} onChange={e => setF({ ...f, message: e.target.value })} />
      <label className="flex gap-2 text-sm"><input type="checkbox" onChange={e => setF({ ...f, consent: e.target.checked })} />I agree to be contacted about this demo request.</label>
      {msg && <p role="status">{msg}</p>}<button disabled={!f.consent} className="rounded bg-green-400 py-2 font-semibold text-black disabled:opacity-50">Request demo</button></form></S>
    <S t="Contact Datavero Technologies">{contact ? <a className="underline" href={`mailto:${contact}`}>{contact}</a> : <p className="text-neutral-400">Use the demo request form above.</p>}</S></main>);
}
