import { useEffect, useState } from "react";
import { inr } from "./api";
const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export default function Pay({ done }: { done: any }) {
  const [state, setState] = useState<"idle" | "waiting" | "paid" | "failed" | "timeout">("idle");
  const [code, setCode] = useState<string | null>(null);
  if (!done.order_id) return <div className="rounded bg-neutral-900 p-5"><p className="font-semibold">Registration received.</p>
    <p>Your membership ID is <b>{done.member_code}</b>. Online payment is not configured for this gym, so your membership stays <b>pending</b> until the gym confirms your payment.</p></div>;

  function open() {
    const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => new (window as any).Razorpay({ key: done.key_id, order_id: done.order_id, amount: done.amount_paise, currency: "INR",
      name: "Membership payment", handler: () => poll(), modal: { ondismiss: () => setState("idle") } }).open();
    document.body.appendChild(s); // note: the browser callback is NOT trusted; the webhook activates the membership
  }
  async function poll() {
    setState("waiting");
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 3000));
      const j = await fetch(`${API}/api/payments/${done.payment_id}/status`).then(r => r.json()).catch(() => null);
      if (j?.status === "paid") { setCode(j.card_code); return setState("paid"); }
      if (j?.status === "failed") return setState("failed");
    }
    setState("timeout");
  }
  return (<div className="rounded bg-neutral-900 p-5">
    <p>Membership ID: <b>{done.member_code}</b></p><p>Amount due: <b>{inr(done.amount_paise)}</b> (Razorpay test mode)</p>
    {state === "idle" && <button onClick={open} className="mt-3 rounded bg-green-400 px-4 py-2 font-semibold text-black">Pay now</button>}
    {state === "waiting" && <p role="status" className="mt-3">Waiting for the bank to confirm your payment…</p>}
    {state === "paid" && <p className="mt-3 text-green-400">Payment verified. <a className="underline" href={`/card/${code}`}>Open your membership card</a></p>}
    {state === "failed" && <p role="alert" className="mt-3 text-red-400">Payment failed. Your membership was not activated.</p>}
    {state === "timeout" && <p className="mt-3">Not confirmed yet. If you were charged, your membership activates automatically once confirmed.</p>}
  </div>);
}
