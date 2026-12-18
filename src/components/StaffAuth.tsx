"use client";
import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { getBrowserClient } from "@/lib/browser";
import { Segmented } from "./ui";

type Mode = "in" | "up";
type Agency = { code: string; name: string };
type Msg = { ok: boolean; text: string } | null;

/**
 * Sign in, or ask for staff access. Creating an account grants nothing by itself:
 * a central admin has to approve it and choose the department (see 0005_staff_signup.sql).
 * Once signed in, the page that shows this card re-renders through onAuthStateChange.
 */
export default function StaffAuth({ eyebrow, idPrefix, allowSignup = true, onSignedIn, initialMode = "in", bare = false }: {
  eyebrow: string; idPrefix: string; allowSignup?: boolean; onSignedIn?: () => void;
  initialMode?: Mode; // which side to open on
  bare?: boolean; // no card or eyebrow of its own: used inside the landing page sign-in modal
}) {
  const sb = getBrowserClient();
  const [mode, setMode] = useState<Mode>(allowSignup ? initialMode : "in");
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [name, setName] = useState("");
  const [agency, setAgency] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!allowSignup) return;
    sb.from("agencies").select("code,name,level").order("name").then(({ data }) => {
      setAgencies(((data ?? []) as (Agency & { level: string })[]).filter((a) => a.level !== "triage"));
    });
  }, [sb, allowSignup]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setMsg(null);

    if (mode === "in") {
      setBusy(true);
      const { error } = await sb.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) setMsg({ ok: false, text: `Sign-in failed: ${error.message}` });
      else onSignedIn?.();
      return;
    }

    if (name.trim().length < 2) return setMsg({ ok: false, text: "Enter your full name." });
    if (!agency) return setMsg({ ok: false, text: "Choose the department you work in." });
    if (password.length < 8) return setMsg({ ok: false, text: "Use a password of at least 8 characters." });

    setBusy(true);
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name.trim(), agency } } });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    if (data.session) { onSignedIn?.(); return; } // signed in straight away: the department page shows "waiting for approval"
    setMsg({ ok: true, text: "Request sent. Confirm your email if you receive a message, then sign in. You will see issues once an admin approves you." });
    setMode("in");
  }

  return (
    <form onSubmit={submit} className={bare ? "auth-form" : "panel auth-card"}>
      {!bare && <span className="eyebrow">{eyebrow}</span>}
      <h2>{mode === "in" ? "Sign in" : "Request staff access"}</h2>
      {allowSignup && (
        <Segmented<Mode> label="Sign in or request access" value={mode} onChange={(m) => { setMode(m); setMsg(null); setShowPassword(false); }}
          options={[{ id: "in", label: "Sign in" }, { id: "up", label: "Request access" }]} />
      )}
      {mode === "up" && (
        <>
          <div className="field"><label htmlFor={`${idPrefix}n`}>Full name</label><input id={`${idPrefix}n`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} /></div>
          <div className="field">
            <label htmlFor={`${idPrefix}a`}>Department</label>
            <select id={`${idPrefix}a`} value={agency} onChange={(e) => setAgency(e.target.value)}>
              <option value="">Choose…</option>
              {agencies.map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}
            </select>
          </div>
        </>
      )}
      <div className="field"><label htmlFor={`${idPrefix}e`}>Email</label><input id={`${idPrefix}e`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></div>
      <div className="field">
        <label htmlFor={`${idPrefix}p`}>Password</label>
        <div className="pw-wrap">
          <input id={`${idPrefix}p`} type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "in" ? "current-password" : "new-password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          <button type="button" className="pw-toggle" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"} aria-controls={`${idPrefix}p`}>
            {showPassword ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
          </button>
        </div>
      </div>
      {mode === "up" && <p className="muted">Your account stays locked until a central admin approves it and confirms your department.</p>}
      {msg && <p className={`msg ${msg.ok ? "ok" : "err"}`} role="status">{msg.text}</p>}
      <button className="primary-btn" type="submit" disabled={busy}>{mode === "in" ? "Sign in" : "Send request"}</button>
    </form>
  );
}
