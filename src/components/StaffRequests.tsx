"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/browser";
import { useStaffInfo } from "@/lib/useStaffRole";
import { REQUESTS_CHANGED } from "@/lib/staffNav";

type Agency = { code: string; name: string; level: string };
type StaffReq = { user_id: string; email: string | null; full_name: string | null; requested_agency: string | null; created_at: string };

/** Pending staff access requests: approve (choosing one department) or decline. Admin only; the database enforces it too. */
export default function StaffRequests() {
  const sb = getBrowserClient();
  const router = useRouter();
  const info = useStaffInfo();
  const isAdmin = info?.role === "triage_admin";
  const [requests, setRequests] = useState<StaffReq[] | null>(null);
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [chosen, setChosen] = useState<Record<string, string>>({}); // department the admin picked per request
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (info === null) router.replace("/");
    else if (info && !isAdmin) router.replace("/dept");
  }, [info, isAdmin, router]);

  const load = useCallback(async () => {
    const [q, a] = await Promise.all([
      sb.from("staff_requests").select("user_id,email,full_name,requested_agency,created_at").eq("status", "pending").order("created_at"),
      sb.from("agencies").select("code,name,level").order("name"),
    ]);
    if (q.error || a.error) setLoadError(`Could not load requests: ${(q.error ?? a.error)!.message}`);
    else setLoadError(null);
    setRequests((q.data ?? []) as StaffReq[]);
    // "triage" is a placeholder row, not a department anyone can be assigned to.
    setAgencies(((a.data ?? []) as Agency[]).filter((x) => x.level !== "triage"));
  }, [sb]);

  useEffect(() => { if (isAdmin) void load(); }, [isAdmin, load]);

  async function decide(r: StaffReq, approve: boolean) {
    const agency = chosen[r.user_id] ?? r.requested_agency ?? "";
    if (approve && !agency) return setMsg({ ok: false, text: "Choose a department first." });
    setBusy(true);
    const { error } = approve ? await sb.rpc("approve_staff", { p_user: r.user_id, p_agency: agency }) : await sb.rpc("reject_staff", { p_user: r.user_id });
    if (error) setMsg({ ok: false, text: error.message });
    else {
      setMsg({ ok: true, text: approve ? `${r.full_name || r.email} approved.` : "Request declined." });
      await load();
      window.dispatchEvent(new Event(REQUESTS_CHANGED));
    }
    setBusy(false);
  }

  if (info === undefined) return <p className="muted">Loading…</p>;
  if (!isAdmin) return <p className="muted">Taking you to sign in…</p>;
  if (requests === null) return <p className="muted">Loading…</p>;

  return (
    <section className="panel" aria-label="Staff access requests">
      <div className="panel-heading"><div><h3>Staff access requests ({requests.length})</h3><p>Approving gives the person officer access to one department only.</p></div></div>
      {loadError && <p className="msg err">{loadError}</p>}
      {msg && <p className={`msg ${msg.ok ? "ok" : "err"}`} role="status">{msg.text}</p>}
      {requests.length === 0 && <p className="muted">No pending requests.</p>}
      {requests.map((r) => (
        <div key={r.user_id} className="action-row" style={{ alignItems: "center", marginBottom: 10 }}>
          <span><b>{r.full_name || "No name"}</b> <span className="muted">{r.email}</span></span>
          <select aria-label={`Department for ${r.full_name || r.email}`} value={chosen[r.user_id] ?? r.requested_agency ?? ""} disabled={busy}
            onChange={(e) => setChosen((c) => ({ ...c, [r.user_id]: e.target.value }))}>
            <option value="">Choose department…</option>
            {agencies.map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}
          </select>
          <button type="button" className="primary-btn compact" disabled={busy} onClick={() => decide(r, true)}>Approve</button>
          <button type="button" className="secondary-btn compact" disabled={busy} onClick={() => decide(r, false)}>Decline</button>
        </div>
      ))}
    </section>
  );
}
