"use client";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { Building2, ListChecks } from "lucide-react";
import { getBrowserClient } from "@/lib/browser";
import { COMPACT, useMediaQuery } from "@/lib/useMediaQuery";
import { useStaffInfo } from "@/lib/useStaffRole";
import { usePublishNav, type NavEntry } from "@/lib/staffNav";
import RoutingExplainer from "./RoutingExplainer";
import { agencyVisual } from "./AgencyIcon";
import PriorityExplainer from "./PriorityExplainer";
import { CATEGORY_LABELS, CLUSTER_COLS, STATUSES, STATUS_HELP, STATUS_LABELS, type Cluster } from "@/lib/types";
import LocationCard from "./LocationCard";
import { Complaints, Empty, HistoryList, IssueCard, MapLegend, MapSkeleton, PriorityPill, StatusPill, useRevealInList, type Hist, type RepRow } from "./ui";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <MapSkeleton height={380} /> });

type Profile = { role: "officer" | "triage_admin"; agency_code: string | null };
type Agency = { code: string; name: string; level: string };
type View = "all" | "action" | "progress" | "urgent" | "passed" | "resolved";

const isUrgent = (i: Cluster) => i.status !== "resolved" && (i.priority_level === "critical" || i.priority_level === "high");
const VIEW_TEST: Record<View, (i: Cluster) => boolean> = {
  all: () => true,
  action: (i) => i.status === "open" || i.status === "triaged",
  progress: (i) => i.status === "in_progress",
  urgent: isUrgent,
  passed: (i) => i.status === "referred",
  resolved: (i) => i.status === "resolved",
};
const VIEW_LABEL: Record<View, string> = { all: "All issues", action: "Needs action", progress: "Being worked on", urgent: "Urgent", passed: "Passed on", resolved: "Resolved" };

export default function StaffBoard({ mode }: { mode: "dept" | "triage" }) {
  const sb = getBrowserClient();
  const router = useRouter();
  const info = useStaffInfo();
  const listRef = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [issues, setIssues] = useState<Cluster[]>([]);
  const [sel, setSel] = useState<Cluster | null>(null);
  const [reports, setReports] = useState<RepRow[]>([]);
  const [history, setHistory] = useState<Hist[]>([]);
  const [note, setNote] = useState("");
  const [reqStatus, setReqStatus] = useState<string | null>(null); // my access request: pending / rejected
  const [msg, setMsg] = useState<string | null>(null);
  const [view, setView] = useState<View>("all");
  const stacked = useMediaQuery(COMPACT); // when the board is one column, an issue's details open right under its card
  useRevealInList(listRef, sel?.id ?? null);

  // Admins have one home, /admin. This page (and the triage queue) is for department officers.
  const isAdminUser = profile?.role === "triage_admin";
  useEffect(() => { if (isAdminUser) router.replace("/admin"); }, [isAdminUser, router]);
  useEffect(() => { if (session === null) router.replace("/"); }, [session, router]);

  // The database already limits an officer to their own agency (row-level security), so this map can only ever show theirs.
  // Resolved issues clear from the map but stay in the list as the record.
  const points = useMemo(
    () => issues.filter((i) => view === "resolved" || i.status !== "resolved").filter(VIEW_TEST[view]).map((i) => ({ id: i.id, lat: i.lat, lng: i.lng, label: i.title, count: i.report_count, level: i.priority_level, radius: i.loc_radius_m })),
    [issues, view],
  );
  const shown = useMemo(() => issues.filter(VIEW_TEST[view]), [issues, view]);
  const counts = useMemo(() => ({
    all: issues.length,
    action: issues.filter(VIEW_TEST.action).length,
    progress: issues.filter(VIEW_TEST.progress).length,
    urgent: issues.filter(VIEW_TEST.urgent).length,
    passed: issues.filter(VIEW_TEST.passed).length,
    resolved: issues.filter(VIEW_TEST.resolved).length,
  }), [issues]);
  const go = useCallback((v: View) => {
    setView(v);
    requestAnimationFrame(() => document.getElementById("issue-list")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);
  // The sidebar shows these as shortcuts with live counts. They are the officer's own queue only.
  const nav: NavEntry[] = (["all", "action", "progress", "urgent", "passed", "resolved"] as View[]).map((v) => ({
    id: v, label: VIEW_LABEL[v], count: counts[v], active: view === v, onSelect: () => go(v),
    icon: v === "all" ? "list" : v === "action" ? "inbox" : v === "progress" ? "clock" : v === "urgent" ? "alert" : v === "passed" ? "building" : "check",
  }));
  usePublishNav(profile?.role === "officer" ? nav : []);

  const nameOf = (code: string | null) => (code ? agencies.find((a) => a.code === code)?.name ?? code : null);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  const loadIssues = useCallback(async (p: Profile) => {
    let q = sb.from("clusters").select(CLUSTER_COLS).order("priority_score", { ascending: false }).limit(300);
    if (p.role === "officer") q = q.eq("agency_code", p.agency_code ?? "");
    if (mode === "triage") q = q.or("needs_review.eq.true,jurisdiction_uncertain.eq.true").neq("status", "resolved");
    const { data } = await q;
    setIssues((data ?? []) as Cluster[]);
  }, [sb, mode]);

  useEffect(() => {
    if (!session) { setProfile(null); return; }
    (async () => {
      const { data: p } = await sb.from("profiles").select("role,agency_code").maybeSingle();
      setProfile(p as Profile | null);
      if (!p) {
        const { data: r } = await sb.from("staff_requests").select("status").maybeSingle();
        setReqStatus((r as { status: string } | null)?.status ?? null);
      }
      if (p) {
        await loadIssues(p as Profile);
        const { data: a } = await sb.from("agencies").select("code,name,level").order("name");
        setAgencies(((a ?? []) as Agency[]).filter((x) => x.level !== "triage"));
      }
    })();
  }, [session, sb, loadIssues]);

  async function open(c: Cluster, scroll = true) {
    setSel(c); setNote(""); setMsg(null);
    if (scroll && stacked) setTimeout(() => document.getElementById(`issue-${c.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    const { data: r } = await sb.rpc("cluster_reports", { p_cluster: c.id });
    const rows = (r ?? []) as RepRow[];
    for (const row of rows) {
      if (row.image_path) {
        const { data: s } = await sb.storage.from("report-images").createSignedUrl(row.image_path, 300);
        row.url = s?.signedUrl;
      }
    }
    setReports(rows);
    const { data: h } = await sb.from("status_history").select("id,to_status,note,created_at").eq("cluster_id", c.id).order("created_at", { ascending: false });
    setHistory((h ?? []) as Hist[]);
  }

  async function act(fn: "set_issue_status" | "reassign_issue", args: Record<string, unknown>) {
    if (!sel || !profile) return;
    const { error } = await sb.rpc(fn, { p_cluster: sel.id, ...args });
    if (error) return setMsg(error.message);
    await loadIssues(profile);
    const { data } = await sb.from("clusters").select(CLUSTER_COLS).eq("id", sel.id).single();
    if (data) await open(data as Cluster, false);
    setMsg("Saved.");
  }

  if (session === undefined) return <p className="muted">Loading…</p>;
  if (!session) {
    return <p className="muted">Taking you to sign in…</p>;
  }
  if (!profile) {
    return (
      <>
        <p className={`msg ${reqStatus === "rejected" ? "err" : "info"}`}>
          {reqStatus === "rejected"
            ? "Your access request was declined. Contact an AlertGov admin if you think this is a mistake."
            : reqStatus === "pending"
              ? "Your request is waiting for approval. You will see your department's issues here once an AlertGov admin approves it."
              : "Your account is not linked to a department yet. Ask an AlertGov admin to add you."}
        </p>
        <button type="button" className="secondary-btn" onClick={() => sb.auth.signOut()}>Sign out</button>
      </>
    );
  }
  if (mode === "triage" && profile.role !== "triage_admin") return <p className="msg err">The triage queue is for triage admins only.</p>;

  if (isAdminUser) return <p className="muted">Taking you to the admin page…</p>;
  const isAdmin = profile.role === "triage_admin";
  // Stacked layout: tapping the open card again closes it, and closing returns you to that card.
  function closeIssue() {
    const id = sel?.id;
    setSel(null);
    if (id) setTimeout(() => document.getElementById(`issue-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }
  function selectCard(c: Cluster) { if (stacked && sel?.id === c.id) closeIssue(); else void open(c); }
  const pick = (id: string) => { const c = issues.find((i) => i.id === id); if (c) void open(c); };
  const deptName = info?.agency_name ?? nameOf(profile.agency_code) ?? profile.agency_code;
  const open_ = issues.filter((i) => i.status !== "resolved");
  const stat = (n: number, label: string) => (
    <span style={{ background: "#ffffff26", borderRadius: 10, padding: "8px 14px", textAlign: "center", fontSize: 12 }}>
      <b style={{ display: "block", font: "700 22px var(--font-display)" }}>{n}</b>{label}
    </span>
  );
  const detailPanel = sel ? (
          <section className="panel detail staff-detail" aria-label="Issue detail">
            <div className="detail-head">
              <span className="eyebrow">ISSUE</span>
              <h2>{sel.title}</h2>
              <div className="issue-meta">
                <StatusPill status={sel.status} />
                <PriorityPill level={sel.priority_level} />
                <span>{CATEGORY_LABELS[sel.category]}</span>
                <span>{sel.lga ?? "LGA unknown"}</span>
                {sel.agency_code ? <span>{sel.agency_code}</span> : <span className="pill review">Unassigned</span>}
              </div>
            </div>
            <h3>Summary</h3>
            <p>{sel.summary}</p>

            <LocationCard issue={sel} landmarks={reports.map((r) => r.landmark ?? "")} />

            <RoutingExplainer issue={sel} audience="officer" agencies={agencies} />
            <PriorityExplainer issue={sel} />

            <h3>Update</h3>
            <div className="field">
              <label htmlFor="n">Note</label>
              <input id="n" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="chip-row" role="group" aria-label="Set status">
              {STATUSES.map((s) => (
                <button key={s} type="button" className={`chip${sel.status === s ? " on" : ""}`} aria-pressed={sel.status === s} onClick={() => act("set_issue_status", { p_status: s, p_note: note || null })}>
                  {STATUS_LABELS[s]}
                </button>
              ))}
            </div>
            <details style={{ marginTop: 8 }}>
              <summary className="muted" style={{ cursor: "pointer" }}>What do these mean?</summary>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {STATUSES.map((s) => <li key={s}><b>{STATUS_LABELS[s]}</b>: {STATUS_HELP[s]}</li>)}
              </ul>
            </details>
            {isAdmin && (
              <div className="field" style={{ marginTop: 14 }}>
                <label htmlFor="a">{sel.agency_code ? "Reassign to agency" : "Assign to agency"}</label>
                <select id="a" value="" onChange={(e) => e.target.value && act("reassign_issue", { p_agency: e.target.value, p_note: note || null })}>
                  <option value="">Choose agency…</option>
                  {agencies.map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}
                </select>
              </div>
            )}
            {msg && <p className="msg" role="status">{msg}</p>}

            <h3>Reports in this issue</h3>
            <Complaints reports={reports} />

            <h3>History</h3>
            <HistoryList history={history} />
            {stacked && <button type="button" className="secondary-btn" style={{ marginTop: 16 }} onClick={closeIssue}>Close details</button>}
          </section>
  ) : null;
  const emptyPanel = (
          <section className="panel staff-detail"><Empty icon={Building2}>Pick an issue on the left to see why it was routed here and to update it.</Empty></section>
  );

  return (
    <>
      {mode === "dept" && !isAdmin && deptName && (
        <section aria-label="Your department"
          style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", background: "var(--blue)", color: "#fff", borderRadius: "var(--radius)", padding: "20px 22px", marginBottom: 16, boxShadow: "0 6px 18px #3978e833" }}>
          {(() => { const { Icon } = agencyVisual(profile.agency_code, deptName); return <Icon size={38} aria-hidden />; })()}
          <div style={{ minWidth: 0, flex: "1 1 240px" }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.5, opacity: 0.85 }}>YOUR DEPARTMENT</span>
            <h2 style={{ color: "#fff", margin: "2px 0 0", font: "800 clamp(20px, 5vw, 30px)/1.15 var(--font-display)", letterSpacing: -0.5 }}>{deptName}</h2>
            {info?.full_name && <p style={{ margin: "6px 0 0", opacity: 0.9 }}>Signed in as {info.full_name}</p>}
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {stat(open_.length, "open")}
            {stat(open_.filter((i) => i.priority_level === "critical" || i.priority_level === "high").length, "urgent")}
            {stat(issues.length - open_.length, "resolved")}
          </div>
        </section>
      )}

      <div className="toolbar">
        <span className="result-count">
          {shown.length} of {issues.length} issue{issues.length === 1 ? "" : "s"}
        </span>
        {mode === "dept" && isAdmin && <Link className="text-link" href="/triage">Open triage queue</Link>}
        <button type="button" className="secondary-btn compact" onClick={() => sb.auth.signOut()}>Sign out</button>
      </div>

      {mode === "dept" && !isAdmin && (
        <div className="chip-row" role="group" aria-label="Filter issues" style={{ marginBottom: 12 }}>
          {(["all", "action", "progress", "urgent", "passed", "resolved"] as View[]).map((v) => (
            <button key={v} type="button" className={`chip${view === v ? " on" : ""}`} aria-pressed={view === v} onClick={() => go(v)}>
              {VIEW_LABEL[v]} · {counts[v]}
            </button>
          ))}
        </div>
      )}

      {mode === "dept" && (
        <section className="panel map-panel" aria-label="Issue map" style={{ marginBottom: 16 }}>
          <MapView points={points} onSelect={pick} selectedId={sel?.id ?? null} height={380} />
          <MapLegend />
        </section>
      )}

      <div className="board staff-board" id="issue-list">
        <div className="issue-scroll" ref={listRef}>
          {!shown.length && <div className="panel"><Empty icon={ListChecks}>{issues.length ? `Nothing under "${VIEW_LABEL[view]}".` : "Nothing in this queue."}</Empty></div>}
          {shown.map((i) => (
            <Fragment key={i.id}>
              <IssueCard issue={i} selected={sel?.id === i.id} onSelect={() => selectCard(i)} showReview>
                <p className="issue-counts">{i.report_count} report{i.report_count === 1 ? "" : "s"}{i.affected_count > 0 ? ` · ${i.affected_count} also affected` : ""}</p>
              </IssueCard>
              {stacked && sel?.id === i.id && detailPanel}
            </Fragment>
          ))}
        </div>

        {!stacked && (detailPanel ?? emptyPanel)}
      </div>
    </>
  );
}
