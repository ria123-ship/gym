import { FormEvent, useState } from "react";
import { supabase } from "./api";
const inp = "w-full rounded border border-neutral-700 bg-neutral-900 p-2";
export default function AuthBox() {
  const [mode, setMode] = useState<"in" | "up">("up"); const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [msg, setMsg] = useState("");
  async function go(e: FormEvent) { e.preventDefault(); setMsg("");
    if (mode === "up") { const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split("#")[0] } });
      setMsg(error ? error.message : data.session ? "Account created." : "Check your inbox and click the verification link, then sign in."); }
    else { const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) setMsg(error.message); } }
  return (<form onSubmit={go} className="grid max-w-md gap-3 rounded bg-neutral-900 p-5">
    <p className="font-semibold">{mode === "up" ? "Create your account to join" : "Sign in to join"}</p>
    <input required type="email" placeholder="Email" className={inp} onChange={e => setEmail(e.target.value)} />
    <input required type="password" minLength={8} placeholder="Password (8+ characters)" className={inp} onChange={e => setPassword(e.target.value)} />
    {msg && <p role="status" className="text-sm">{msg}</p>}
    <button className="rounded bg-green-400 py-2 font-semibold text-black">{mode === "up" ? "Create account" : "Sign in"}</button>
    <button type="button" className="text-sm underline" onClick={() => setMode(mode === "up" ? "in" : "up")}>{mode === "up" ? "Already have an account? Sign in" : "New here? Create an account"}</button></form>);
}
