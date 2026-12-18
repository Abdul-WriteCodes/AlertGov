"use client";
import LocationCard from "./LocationCard";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { ArrowLeft, CheckCircle2, ChevronDown, CircleAlert, Inbox, LayoutGrid, ListChecks } from "lucide-react";
import { getBrowserClient } from "@/lib/browser";
import { usePublishNav, type NavEntry } from "@/lib/staffNav";
import { COMPACT, useMediaQuery } from "@/lib/useMediaQuery";
import RoutingExplainer, { type RuleLite } from "./RoutingExplainer";
import AgencyIcon from "./AgencyIcon";
import AgencyTile from "./AgencyTile";
import PriorityExplainer from "./PriorityExplainer";
import { CATEGORY_LABELS, CLUSTER_COLS, type Cluster } from "@/lib/types";
import {
  Complaints, Empty, HistoryList, IssueCard, MapLegend, MapSkeleton, Metric, PriorityPill, Segmented, StatusPill, useRevealInList,
  type Hist, type RepRow,
} from "./ui";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <MapSkeleton height={520} /> });

type Profile = { role: "officer" | "triage_admin"; agency_code: string | null };
type Agency = { code: string; name: string; level: string };
type Filter = "unresolved" | "resolved" | "all";
type Scope = "all" | "none" | string; // "all", "none" (no agency yet) or an agency code

export default function AdminBoard() {
  const sb = getBrowserClient();
  const router = useRouter();
  const detailRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [issues, setIssues] = useState<Cluster[]>([]);
  const [rules, setRules] = useState<RuleLite[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>("all");
  const [filter, setFilter] = useState<Filter>("unresolved");
  const [selId, setSelId] = useState<string | null>(null);
  const [reports, setReports] = useState<RepRow[]>([]);
  const [history, setHistory] = useState<Hist[]>([]);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [agenciesOpen, setAgenciesOpen] = useState(true);
  const stacked = useMediaQuery(COMPACT); // when the board is one column, an issue's details open right under its card
  useRevealInList(listRef, selId);

  // Sidebar shortcuts with live counts. They jump around this page, so they are cheap and need no new screens.
  const jump = useCallback((id: string) => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })), []);
  const awaitingCount = issues.filter((i) => i.status !== "resolved" && !i.agency_code).length;
  const adminNav: NavEntry[] = [
    { id: "overview", label: "Overview", icon: "dashboard", active: scope === "all", onSelect: () => { setScope("all"); window.scrollTo({ top: 0, behavior: "smooth" }); } },
    { id: "review", label: "Awaiting review", icon: "review", count: awaitingCount, active: scope === "none", onSelect: () => { setScope("none"); jump("issue-list"); } },
    { id: "departments", label: "Departments", icon: "building", onSelect: () => { setAgenciesOpen(true); jump("agencies"); } },
  ];
  usePublishNav(profile?.role === "triage_admin" ? adminNav : []);

  // On a phone the agency cards would push the map and list far down the page, so they start closed there.
  useEffect(() => { if (window.matchMedia("(max-width: 760px)").matches) setAgenciesOpen(false); }, []);

  // Officers belong on the department page, not here.
  const isOfficer = profile?.role === "officer";
  useEffect(() => { if (isOfficer) router.replace("/dept"); }, [isOfficer, router]);
  useEffect(() => { if (session === null) router.replace("/"); }, [session, router]);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  const loadAll = useCallback(async () => {
    const [c, a, ru] = await Promise.all([
      sb.from("clusters").select(CLUSTER_COLS).order("priority_score", { ascending: false }).limit(300),
      sb.from("agencies").select("code,name,level").order("name"),
      sb.from("jurisdiction_rules").select("category,road_type,lgas,agency_code,priority"),
    ]);
    setRules((ru.data ?? []) as RuleLite[]);
    if (c.error || a.error) setLoadError(`Could not load data: ${(c.error ?? a.error)!.message}`);
    else setLoadError(null);
    setIssues((c.data ?? []) as Cluster[]);
    // "triage" is a placeholder row, not a department anyone can be assigned to.
    setAgencies(((a.data ?? []) as Agency[]).filter((x) => x.level !== "triage"));
  }, [sb]);

  useEffect(() => {
    if (!session) { setProfile(undefined); return; }
    (async () => {
      const { data: p } = await sb.from("profiles").select("role,agency_code").maybeSingle();
      setProfile((p as Profile | null) ?? null);
      if (p && (p as Profile).role === "triage_admin") await loadAll();
    })();
  }, [session, sb, loadAll]);

  // Per-agency totals, computed from the loaded issues.
  const stats = useMemo(() => {
    const blank = () => ({ unresolved: 0, resolved: 0, complaints: 0, urgent: 0 });
    const byCode = new Map<string, ReturnType<typeof blank>>();
    const none = blank();
    for (const i of issues) {
      const s = i.agency_code ? (byCode.get(i.agency_code) ?? byCode.set(i.agency_code, blank()).get(i.agency_code)!) : none;
      s.complaints += i.report_count;
      if (i.status === "resolved") s.resolved += 1;
      else {
        s.unresolved += 1;
        if (i.priority_level === "critical" || i.priority_level === "high") s.urgent += 1;
      }
    }
    const rows = agencies.map((a) => ({ code: a.code, name: a.name, ...(byCode.get(a.code) ?? blank()) }));
    return { rows, none };
  }, [issues, agencies]);

  const nameOf = useCallback((code: string) => agencies.find((a) => a.code === code)?.name ?? code, [agencies]);
  // Unrouted issues are not in any department's queue: they wait here for the admin.
  const agencyName = useCallback(
    (code: string | null, suggested?: string | null) =>
      code ? nameOf(code) : suggested ? `Not assigned yet · suggested: ${nameOf(suggested)}` : "Not assigned yet",
    [nameOf],
  );

  const shown = useMemo(
    () =>
      issues.filter((i) => {
        if (scope === "none" ? i.agency_code : scope !== "all" && i.agency_code !== scope) return false;
        return filter === "all" ? true : filter === "resolved" ? i.status === "resolved" : i.status !== "resolved";
      }),
    [issues, scope, filter],
  );
  // Each pin carries the agency the AI routed it to, so the map answers "where" and "who" together.
  const points = useMemo(
    () => shown.map((i) => ({ id: i.id, lat: i.lat, lng: i.lng, label: i.title, count: i.report_count, level: i.priority_level, agency: agencyName(i.agency_code, i.suggested_agency_code), radius: i.loc_radius_m })),
    [shown, agencyName],
  );
  const sel = issues.find((i) => i.id === selId) ?? null;

  const openIssue = useCallback(async (id: string, scroll = true) => {
    setSelId(id); setNote(""); setMsg(null); setReports([]); setHistory([]);
    if (scroll) setTimeout(() => {
      if (stacked) document.getElementById(`issue-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      else { detailRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); detailRef.current?.focus({ preventScroll: true }); }
    }, 50);
    const { data: r } = await sb.rpc("cluster_reports", { p_cluster: id });
    const rows = (r ?? []) as RepRow[];
    for (const row of rows) {
      if (row.image_path) {
        const { data: s } = await sb.storage.from("report-images").createSignedUrl(row.image_path, 300);
        row.url = s?.signedUrl;
      }
    }
    setReports(rows);
    const { data: h } = await sb.from("status_history").select("id,to_status,note,created_at").eq("cluster_id", id).order("created_at", { ascending: false });
    setHistory((h ?? []) as Hist[]);
  }, [sb, stacked]);

  // Stacked layout: tapping the open card again closes it, and closing returns you to that card.
  function closeIssue() {
    const id = selId;
    setSelId(null);
    if (id) setTimeout(() => {
      const card = document.getElementById(`issue-${id}`);
      card?.scrollIntoView({ behavior: "smooth", block: stacked ? "start" : "nearest" });
      card?.focus({ preventScroll: true });
    }, 50);
  }
  function selectCard(id: string) { if (stacked && selId === id) closeIssue(); else void openIssue(id); }

  async function act(fn: "set_issue_status" | "reassign_issue", args: Record<string, unknown>, done: string) {
    if (!sel || busy) return;
    setBusy(true);
    const { error } = await sb.rpc(fn, { p_cluster: sel.id, ...args });
    if (error) setMsg({ ok: false, text: error.message });
    else {
      await loadAll();
      await openIssue(sel.id, false);
      setMsg({ ok: true, text: done });
    }
    setBusy(false);
  }

  if (session === undefined) return <p className="muted">Loading…</p>;
  if (!session) {
    return <p className="muted">Taking you to sign in…</p>;
  }
  if (profile === undefined) return <p className="muted">Loading…</p>;
  if (!profile) return <p className="msg err">Your account is not linked to a department yet. Ask an AlertGov admin to add you.</p>;
  if (profile.role !== "triage_admin") {
    return (
      <>
        <p className="muted">Taking you to the department page…</p>
        <button type="button" className="secondary-btn" onClick={() => sb.auth.signOut()}>Sign out</button>
      </>
    );
  }

  const totalUnresolved = issues.filter((i) => i.status !== "resolved").length;
  const totalComplaints = issues.reduce((s, i) => s + i.report_count, 0);
  const totalUrgent = issues.filter((i) => i.status !== "resolved" && (i.priority_level === "critical" || i.priority_level === "high")).length;
  const noneStats = stats.none;
  const awaiting = issues.filter((i) => i.status !== "resolved" && !i.agency_code).length;
  const scopeLabel = scope === "all" ? "All agencies" : scope === "none" ? "Awaiting review" : nameOf(scope);
  const scopeUnresolved = scope === "all" ? totalUnresolved : scope === "none" ? noneStats.unresolved : (stats.rows.find((r) => r.code === scope)?.unresolved ?? 0);
  function pick(next: Scope) {
    setScope(next);
    if (window.matchMedia("(max-width: 760px)").matches) { setAgenciesOpen(false); jump("issue-list"); }
  }

  const detailPanel = sel ? (
          <section className="panel detail" aria-label="Issue detail">
            <div className="detail-head">
              <span className="eyebrow">ISSUE</span>
              <h2>{sel.title}</h2>
              <div className="issue-meta">
                <StatusPill status={sel.status} />
                <PriorityPill level={sel.priority_level} />
                <span>{CATEGORY_LABELS[sel.category]}</span>
                <span>{sel.lga ?? "LGA unknown"}</span>
              </div>
            </div>

            <div className="detail-grid">
              <div>
                <h3>Summary</h3>
                <p>{sel.summary}</p>

                <LocationCard issue={sel} landmarks={reports.map((r) => r.landmark ?? "")} />

                <RoutingExplainer issue={sel} audience="admin" agencies={agencies} rules={rules} busy={busy}
                  onAssign={(code) => act("reassign_issue", { p_agency: code, p_note: note || null }, "Assigned. The department can now see it.")} />
                <PriorityExplainer issue={sel} />

                <h3>Action</h3>
                <div className="field">
                  <label htmlFor="an">Note (optional)</label>
                  <input id="an" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Cleared by the sanitation team" />
                </div>
                <div className="action-row">
                  {sel.status !== "resolved" ? (
                    <button type="button" className="primary-btn" disabled={busy} onClick={() => act("set_issue_status", { p_status: "resolved", p_note: note || null }, "Marked as resolved.")}>
                      Mark as resolved
                    </button>
                  ) : (
                    <button type="button" className="secondary-btn" disabled={busy} onClick={() => act("set_issue_status", { p_status: "open", p_note: note || "Reopened" }, "Reopened.")}>
                      Reopen
                    </button>
                  )}
                  <select aria-label={sel.agency_code ? "Reassign to agency" : "Assign to agency"} value="" disabled={busy}
                    onChange={(e) => e.target.value && act("reassign_issue", { p_agency: e.target.value, p_note: note || null }, sel.agency_code ? "Reassigned." : "Assigned. The department can now see it.")}>
                    <option value="">{sel.agency_code ? "Reassign to a different department…" : "Choose a department…"}</option>
                    {agencies.filter((a) => a.code !== sel.agency_code && (sel.agency_code || a.code !== sel.suggested_agency_code)).map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}
                  </select>
                </div>
                {msg && <p className={`msg ${msg.ok ? "ok" : "err"}`} role="status">{msg.text}</p>}

                <h3>History</h3>
                <HistoryList history={history} />
              </div>

              <div>
                <h3>Complaints in this issue ({sel.report_count})</h3>
                <Complaints reports={reports} />
              </div>
            </div>
            {stacked && <button type="button" className="secondary-btn" style={{ marginTop: 16 }} onClick={closeIssue}>Close details</button>}
          </section>
  ) : null;

  return (
    <>
      <div className="toolbar">
        <span className="result-count">Signed in as admin</span>
        <button type="button" className="secondary-btn compact" onClick={() => sb.auth.signOut()}>Sign out</button>
      </div>

      <section className="metrics-grid" aria-label="Summary">
        <Metric label="Unresolved issues" value={totalUnresolved} sub={`${totalUrgent} urgent`} icon={CircleAlert} tone="amber" />
        <Metric label="Awaiting your review" value={awaiting} sub="AI was not sure, so no department has these" icon={ListChecks} tone="purple" />
        <Metric label="Complaints received" value={totalComplaints} sub="across all agencies" icon={Inbox} tone="blue" />
        <Metric label="Resolved" value={issues.length - totalUnresolved} sub="closed and on record" icon={CheckCircle2} tone="green" />
      </section>

      {loadError && <p className="msg err">{loadError}</p>}

      <section className="panel agencies" id="agencies">
        <div className="panel-heading" style={agenciesOpen ? undefined : { marginBottom: 8 }}>
          <div>
            <h3>Agencies</h3>
            {agenciesOpen
              ? <p>Pick an agency to filter the map and the list. Issues the AI was unsure about wait under &quot;Awaiting review&quot; until you assign them.</p>
              : <p role="status">Showing: <b>{scopeLabel}</b> · {scopeUnresolved} unresolved</p>}
          </div>
          <button type="button" className="secondary-btn compact" aria-expanded={agenciesOpen} aria-controls="agency-grid" onClick={() => setAgenciesOpen((o) => !o)}>
            {agenciesOpen ? "Hide" : "Show"}
            <ChevronDown size={16} aria-hidden style={{ transform: agenciesOpen ? "rotate(180deg)" : undefined, transition: "transform .15s" }} />
          </button>
        </div>
        <div className="agency-grid" id="agency-grid" hidden={!agenciesOpen} role="group" aria-label="Choose an agency">
          <AgencyTile leading={<span aria-hidden style={{ flex: "none", width: 34, height: 34, borderRadius: 10, display: "inline-grid", placeItems: "center", background: "#3978e826", color: "var(--blue)" }}><LayoutGrid size={18} aria-hidden /></span>} name="All agencies" unresolved={totalUnresolved} complaints={totalComplaints} urgent={totalUrgent} resolved={issues.length - totalUnresolved} on={scope === "all"} onClick={() => pick("all")} />
          {(noneStats.unresolved + noneStats.resolved > 0) && (
            <AgencyTile leading={<span aria-hidden style={{ flex: "none", width: 34, height: 34, borderRadius: 10, display: "inline-grid", placeItems: "center", background: "#f2b50a30", color: "#b78103" }}><ListChecks size={18} aria-hidden /></span>} name="Awaiting review" unresolved={noneStats.unresolved} complaints={noneStats.complaints} urgent={noneStats.urgent} resolved={noneStats.resolved} on={scope === "none"} onClick={() => pick("none")} />
          )}
          {stats.rows.map((r) => (
            <AgencyTile key={r.code} leading={<AgencyIcon code={r.code} name={r.name} />} name={r.name} unresolved={r.unresolved} complaints={r.complaints} urgent={r.urgent} resolved={r.resolved} on={scope === r.code} onClick={() => pick(r.code)} />
          ))}
        </div>
      </section>

      <div className="toolbar" id="issue-list">
        <Segmented<Filter> label="Show issues" value={filter} onChange={setFilter}
          options={[{ id: "unresolved", label: "Unresolved" }, { id: "resolved", label: "Resolved" }, { id: "all", label: "All" }]} />
        <span className="result-count">{shown.length} issue{shown.length === 1 ? "" : "s"} shown</span>
      </div>

      <div className="board">
        <section className="panel map-panel" aria-label="Issue map">
          <MapView points={points} onSelect={openIssue} selectedId={selId} height={520} />
          <MapLegend />
        </section>
        {!stacked && sel ? (
          <div className="issue-detail-pane" ref={detailRef} tabIndex={-1} role="region" aria-label="Issue details">
            <button type="button" className="secondary-btn compact" onClick={closeIssue}><ArrowLeft size={16} aria-hidden /> All issues</button>
            {detailPanel}
          </div>
        ) : (
          <div className="issue-scroll" ref={listRef}>
            {!shown.length && <div className="panel"><Empty>No issues here.</Empty></div>}
            {shown.map((i) => (
              <Fragment key={i.id}>
                <IssueCard issue={i} selected={selId === i.id} onSelect={() => selectCard(i.id)} agency={agencyName(i.agency_code, i.suggested_agency_code)} agencyCode={i.agency_code} showReview>
                  <p className="issue-counts">{i.report_count} complaint{i.report_count === 1 ? "" : "s"}</p>
                </IssueCard>
                {stacked && sel?.id === i.id && detailPanel}
              </Fragment>
            ))}
          </div>
        )}
      </div>

    </>
  );
}
