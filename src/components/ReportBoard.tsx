"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Clock, FilePlus2, FileText, Printer, Timer } from "lucide-react";
import { getBrowserClient } from "@/lib/browser";
import { useStaffInfo } from "@/lib/useStaffRole";
import { CATEGORY_LABELS, STATUSES, STATUS_LABELS, type Cluster, type Status } from "@/lib/types";
import { Empty, Metric, PriorityPill, Segmented, StatusPill } from "./ui";

/** What the database function agency_report (migration 0010) returns. Counts and titles only: no coordinates. */
type Report = {
  generated_at: string;
  days: number | null;
  scope: { all: boolean; agency_code: string | null; agency_name: string | null };
  totals: {
    new_issues: number; new_reports: number; active: number; urgent: number; awaiting_routing: number;
    resolved_period: number; median_days: number | null; oldest_days: number | null;
    by_status: Record<Status, number>;
  };
  by_category: { category: string; new: number; active: number }[];
  by_lga: { lga: string; new: number; active: number }[];
  trend: { week: string; new: number; resolved: number }[];
  needs_attention: { title: string; lga: string | null; status: Status; priority: Cluster["priority_level"]; reports: number; age_days: number; agency: string | null }[];
  by_agency: { code: string; name: string; new: number; active: number; resolved: number; median_days: number | null; oldest_days: number | null }[];
};
type Range = "7" | "30" | "90" | "all";
type Agency = { code: string; name: string };

const RANGE_LABEL: Record<Range, string> = { "7": "Last 7 days", "30": "Last 30 days", "90": "Last 90 days", all: "All time" };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const days = (n: number | null) => (n === null ? "–" : plural(n, "day"));
const weekLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * The summary report. `view` says which page it sits on: admins get the all-departments overview (and can narrow it to
 * one department), officers get their own department. The database decides what each person may see, so this screen
 * only draws what it is given.
 */
export default function ReportBoard({ view }: { view: "admin" | "dept" }) {
  const sb = getBrowserClient();
  const router = useRouter();
  const info = useStaffInfo();
  const [range, setRange] = useState<Range>("30");
  const [agency, setAgency] = useState<string>("");
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allowed = view === "admin" ? info?.role === "triage_admin" : info?.role === "officer";

  useEffect(() => {
    if (info === null) router.replace("/");
    else if (info && !allowed) router.replace(info.role === "triage_admin" ? "/admin/summary" : "/dept/summary");
  }, [info, allowed, router]);

  useEffect(() => {
    if (!allowed || view !== "admin") return;
    sb.from("agencies").select("code,name").order("name").then(({ data }) => setAgencies((data ?? []) as Agency[]));
  }, [sb, allowed, view]);

  useEffect(() => {
    if (!allowed) return;
    let live = true;
    setBusy(true);
    setError(null);
    sb.rpc("agency_report", { p_days: range === "all" ? null : Number(range), p_agency: view === "admin" && agency ? agency : null })
      .then(({ data, error: e }) => {
        if (!live) return;
        setBusy(false);
        if (e) setError(e.message); else setReport(data as Report);
      });
    return () => { live = false; };
  }, [sb, allowed, view, range, agency]);

  if (info === undefined) return <p className="muted">Loading…</p>;
  if (!allowed) return <p className="muted">Taking you to sign in…</p>;
  if (error) return <p className="msg err">{error}. Has migration 0010 been run in Supabase?</p>;
  if (!report) return <p className="muted">Loading…</p>;

  const t = report.totals;
  const scopeName = report.scope.all ? "All departments" : report.scope.agency_name ?? report.scope.agency_code ?? "Department";
  const prepared = new Date(report.generated_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });
  const statusTotal = STATUSES.reduce((n, s) => n + (t.by_status[s] ?? 0), 0);
  const hasData = statusTotal > 0;
  const trendMax = Math.max(1, ...report.trend.flatMap((w) => [w.new, w.resolved]));

  return (
    <>
      <div className="toolbar no-print">
        <Segmented<Range> label="Time range" value={range} onChange={setRange}
          options={(Object.keys(RANGE_LABEL) as Range[]).map((id) => ({ id, label: RANGE_LABEL[id] }))} />
        {view === "admin" && (
          <label className="muted" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            Department
            <select value={agency} onChange={(e) => setAgency(e.target.value)} aria-label="Department"
              style={{ minHeight: 36, borderRadius: 8, border: "1px solid var(--line-strong)", background: "var(--card)", color: "var(--ink)", padding: "0 10px", font: "inherit" }}>
              <option value="">All departments</option>
              {agencies.map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}
            </select>
          </label>
        )}
        <button type="button" className="secondary-btn compact" onClick={() => window.print()} style={{ marginLeft: "auto" }}>
          <Printer size={16} aria-hidden /> Download PDF
        </button>
        {busy && <span className="muted" role="status">Updating…</span>}
      </div>

      <section className="panel" aria-label="Report details" style={{ marginBottom: 16 }}>
        <div className="panel-heading" style={{ marginBottom: 0 }}>
          <div>
            <h3 style={{ fontSize: 18 }}>{scopeName}</h3>
            <p>{RANGE_LABEL[range]} · Prepared {prepared}</p>
          </div>
          <FileText size={22} aria-hidden style={{ color: "var(--muted)", flexShrink: 0 }} />
        </div>
        <p className="muted" style={{ margin: "12px 0 0", fontSize: 12 }}>
          Demo data: AlertGov is not connected to any government system, and routing is simulated. Figures count citizen reports and issues, not verified incidents.
        </p>
      </section>

      {!hasData ? (
        <section className="panel"><Empty icon={FileText}>No issues for {report.scope.all ? "any department" : "this department"} yet, so there is nothing to report.</Empty></section>
      ) : (
        <>
          <section className="metrics-grid" aria-label="Summary">
            <Metric label="New issues" value={t.new_issues} sub={`From ${plural(t.new_reports, "citizen report")} (${RANGE_LABEL[range].toLowerCase()})`} icon={FilePlus2} tone="blue" />
            <Metric label="Open now" value={t.active} sub={t.urgent > 0 ? `${t.urgent} urgent (critical or high)` : "None urgent"} icon={Clock} tone={t.urgent > 0 ? "amber" : "green"} />
            <Metric label="Resolved" value={t.resolved_period} sub={`Marked resolved (${RANGE_LABEL[range].toLowerCase()})`} icon={CircleCheck} tone="green" />
            <Metric label="Typical time to resolve" value={days(t.median_days)} sub={t.oldest_days === null ? "Nothing open" : `Oldest open issue: ${days(t.oldest_days)}`} icon={Timer} tone="purple" />
          </section>

          {report.scope.all && t.awaiting_routing > 0 && (
            <p className="msg info" role="note" style={{ marginBottom: 16 }}>
              {plural(t.awaiting_routing, "open issue")} {t.awaiting_routing === 1 ? "is" : "are"} still waiting to be assigned to a department.
            </p>
          )}

          <section className="panel" aria-label="Needs attention first" style={{ marginBottom: 16 }}>
            <div className="panel-heading"><div><h3>Needs attention first</h3><p>The open issues with the highest priority score right now.</p></div></div>
            {report.needs_attention.length === 0 ? <p className="muted">Nothing is open.</p> : (
              <div className="table-scroll">
                <table>
                  <thead><tr><th>Issue</th><th>Priority</th><th>Status</th><th>Area</th><th>Open for</th><th>Reports</th>{report.scope.all && <th>Department</th>}</tr></thead>
                  <tbody>
                    {report.needs_attention.map((n, i) => (
                      <tr key={`${n.title}-${i}`}>
                        <td>{n.title}</td>
                        <td><PriorityPill level={n.priority} /></td>
                        <td><StatusPill status={n.status} /></td>
                        <td>{n.lga ?? "Not stated"}</td>
                        <td>{days(n.age_days)}</td>
                        <td>{n.reports}</td>
                        {report.scope.all && <td>{n.agency ?? "Not assigned yet"}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {view === "admin" && report.scope.all && (
            <section className="panel" aria-label="By department" style={{ marginBottom: 16 }}>
              <div className="panel-heading"><div><h3>By department</h3><p>Time to resolve depends on departments updating their issue statuses, so a slow figure can also mean updates are missing.</p></div></div>
              {report.by_agency.length === 0 ? <p className="muted">No department has issues in this range.</p> : (
                <div className="table-scroll">
                  <table>
                    <thead><tr><th>Department</th><th>New</th><th>Open now</th><th>Resolved</th><th>Typical time to resolve</th><th>Oldest open</th></tr></thead>
                    <tbody>
                      {report.by_agency.map((a) => (
                        <tr key={a.code}><td>{a.name}</td><td>{a.new}</td><td>{a.active}</td><td>{a.resolved}</td><td>{days(a.median_days)}</td><td>{days(a.oldest_days)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          <section className="panel" aria-label="Where issues stand" style={{ marginBottom: 16 }}>
            <div className="panel-heading"><div><h3>Where issues stand today</h3><p>Every issue on record, by current status. This is a snapshot, so it does not change with the time range.</p></div></div>
            {STATUSES.map((s) => {
              const n = t.by_status[s] ?? 0;
              return (
                <div key={s} style={{ display: "grid", gridTemplateColumns: "minmax(110px, 1fr) 2fr auto", alignItems: "center", gap: 12, marginBottom: 10 }}>
                  <span>{STATUS_LABELS[s]}</span>
                  <div style={{ height: 10, borderRadius: 999, background: "var(--line)" }} role="img" aria-label={`${plural(n, "issue")} ${STATUS_LABELS[s].toLowerCase()}`}>
                    <div style={{ width: `${Math.max((n / statusTotal) * 100, n > 0 ? 3 : 0)}%`, height: "100%", borderRadius: 999, background: s === "resolved" ? "var(--green)" : "var(--blue)" }} />
                  </div>
                  <span className="muted" style={{ whiteSpace: "nowrap" }}>{n}</span>
                </div>
              );
            })}
          </section>

          <section className="panel" aria-label="Last 8 weeks" style={{ marginBottom: 16 }}>
            <div className="panel-heading"><div><h3>Last 8 weeks</h3><p>New issues and resolved issues each week (weeks start on Monday). This also stays the same whatever time range you pick.</p></div></div>
            <div className="legend" aria-hidden style={{ marginBottom: 10 }}>
              <span><i className="dot" style={{ background: "var(--blue)" }} />New</span>
              <span><i className="dot" style={{ background: "var(--green)" }} />Resolved</span>
            </div>
            {report.trend.map((w) => (
              <div key={w.week} style={{ display: "grid", gridTemplateColumns: "64px 1fr", alignItems: "center", gap: 12, marginBottom: 8 }}
                role="group" aria-label={`Week of ${weekLabel(w.week)}: ${plural(w.new, "new issue")}, ${w.resolved} resolved`}>
                <span className="muted">{weekLabel(w.week)}</span>
                <div style={{ display: "grid", gap: 3 }}>
                  {([["new", "var(--blue)", w.new], ["resolved", "var(--green)", w.resolved]] as const).map(([k, colour, n]) => (
                    <div key={k} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div style={{ width: `${Math.max((n / trendMax) * 100, n > 0 ? 2 : 0)}%`, height: 8, borderRadius: 999, background: colour }} />
                      <span className="muted" style={{ fontSize: 12 }}>{n}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section className="panel" aria-label="By category" style={{ marginBottom: 16 }}>
            <div className="panel-heading"><div><h3>By type of problem</h3><p>New issues in the time range, and how many of each type are open now.</p></div></div>
            <div className="table-scroll">
              <table>
                <thead><tr><th>Type</th><th>New</th><th>Open now</th></tr></thead>
                <tbody>
                  {report.by_category.map((c) => (
                    <tr key={c.category}><td>{CATEGORY_LABELS[c.category as keyof typeof CATEGORY_LABELS] ?? c.category}</td><td>{c.new}</td><td>{c.active}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel" aria-label="By area" style={{ marginBottom: 16 }}>
            <div className="panel-heading"><div><h3>By area</h3><p>The local government areas with the most open issues. Areas only, never exact locations.</p></div></div>
            <div className="table-scroll">
              <table>
                <thead><tr><th>Local government area</th><th>New</th><th>Open now</th></tr></thead>
                <tbody>
                  {report.by_lga.map((a) => <tr key={a.lga}><td>{a.lga}</td><td>{a.new}</td><td>{a.active}</td></tr>)}
                </tbody>
              </table>
            </div>
          </section>

          <p className="muted" style={{ marginTop: 6, fontSize: 12 }}>
            How to read this report: one issue can combine many citizen reports about the same problem. &quot;Open now&quot; means open, acknowledged or being worked on.
            Time to resolve is counted from the first report until the issue was marked resolved, and the typical figure is the median.
          </p>
        </>
      )}
    </>
  );
}
