"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Brain, CircleCheck, Gauge, UserCheck, Wrench } from "lucide-react";
import { getBrowserClient } from "@/lib/browser";
import { useStaffInfo } from "@/lib/useStaffRole";
import { CATEGORY_LABELS } from "@/lib/types";
import { Empty, Metric, Segmented } from "./ui";

type Stats = {
  total: number; ai_alone: number; awaiting: number; human_decided: number;
  confident_total: number; confident_corrected: number;
  unsure_total: number; unsure_decided: number; suggestion_accepted: number; history_unknown: number;
  by_category: { category: string; total: number; corrected: number }[];
  top_corrections: { from: string; to: string; n: number }[];
};
type Range = "30" | "all";

const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : "–");

export default function AccuracyBoard() {
  const sb = getBrowserClient();
  const router = useRouter();
  const info = useStaffInfo();
  const [range, setRange] = useState<Range>("all");
  const [stats, setStats] = useState<Stats | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (info === null) router.replace("/");
    else if (info && info.role !== "triage_admin") router.replace("/dept");
  }, [info, router]);

  const isAdmin = info?.role === "triage_admin";
  useEffect(() => {
    if (!isAdmin) return;
    setError(null);
    sb.rpc("ai_accuracy", { p_days: range === "30" ? 30 : null }).then(({ data, error: e }) => {
      if (e) setError(e.message); else setStats(data as Stats);
    });
  }, [sb, isAdmin, range]);
  useEffect(() => {
    if (!isAdmin) return;
    sb.from("agencies").select("code,name").then(({ data }) => {
      setNames(Object.fromEntries(((data ?? []) as { code: string; name: string }[]).map((a) => [a.code, a.name])));
    });
  }, [sb, isAdmin]);

  if (info === undefined) return <p className="muted">Loading…</p>;
  if (!isAdmin) return <p className="muted">Taking you to sign in…</p>;
  if (error) return <p className="msg err">{error}. Has migration 0006 been run in Supabase?</p>;
  if (!stats) return <p className="muted">Loading…</p>;

  const nm = (code: string) => names[code] ?? code;
  const hasData = stats.total > 0;

  return (
    <>
      <div className="toolbar">
        <Segmented<Range> label="Time range" value={range} onChange={setRange}
          options={[{ id: "30", label: "Last 30 days" }, { id: "all", label: "All time" }]} />
        <span className="result-count">{stats.total} issue{stats.total === 1 ? "" : "s"} in this range</span>
      </div>

      {!hasData ? (
        <section className="panel"><Empty icon={Brain}>No issues in this range yet.</Empty></section>
      ) : (
        <>
          <section className="metrics-grid" aria-label="AI accuracy summary">
            <Metric label="Routed on its own" value={stats.ai_alone} sub={`${pct(stats.ai_alone, stats.total)} of issues went straight to a department`} icon={Gauge} tone="blue" />
            <Metric label="Sent to you for review" value={pct(stats.unsure_total, stats.confident_total + stats.unsure_total)} sub={`${stats.unsure_total} issue${stats.unsure_total === 1 ? "" : "s"} the AI was not sure about`} icon={UserCheck} tone="purple" />
            <Metric label="Confident routing you changed" value={pct(stats.confident_corrected, stats.confident_total)} sub={`${stats.confident_corrected} of ${stats.confident_total} confident routings were corrected`} icon={Wrench} tone={stats.confident_corrected > 0 ? "amber" : "green"} />
            <Metric label="AI suggestions you accepted" value={pct(stats.suggestion_accepted, stats.unsure_decided)} sub={`${stats.suggestion_accepted} of ${stats.unsure_decided} decided reviews matched the AI's guess`} icon={CircleCheck} tone="green" />
          </section>

          <section className="panel" aria-label="By category">
            <div className="panel-heading"><div><h3>Where the AI gets it wrong</h3><p>Share of issues in each category that an admin sent to a different department than the AI chose. A high figure usually means a routing rule for that category needs fixing.</p></div></div>
            {stats.by_category.length === 0 && <p className="muted">No data yet.</p>}
            {stats.by_category.map((c) => {
              const rate = c.total ? c.corrected / c.total : 0;
              return (
                <div key={c.category} style={{ display: "grid", gridTemplateColumns: "minmax(120px, 1.2fr) 2fr auto", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <span>{CATEGORY_LABELS[c.category as keyof typeof CATEGORY_LABELS] ?? c.category}</span>
                  <div style={{ height: 10, borderRadius: 999, background: "var(--line)" }} role="img" aria-label={`${pct(c.corrected, c.total)} corrected`}>
                    <div style={{ width: `${Math.max(rate * 100, rate > 0 ? 4 : 0)}%`, height: "100%", borderRadius: 999, background: rate >= 0.3 ? "var(--red, #e5484d)" : "var(--amber)" }} />
                  </div>
                  <span className="muted" style={{ whiteSpace: "nowrap" }}>{c.corrected} of {c.total} ({pct(c.corrected, c.total)})</span>
                </div>
              );
            })}
          </section>

          <section className="panel" aria-label="Most common corrections" style={{ marginTop: 16 }}>
            <div className="panel-heading"><div><h3>Most common corrections</h3><p>The AI&apos;s first choice against the department you picked instead.</p></div></div>
            {stats.top_corrections.length === 0 ? (
              <p className="muted">You have not changed any of the AI&apos;s routing yet.</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead><tr><th>AI chose</th><th>You chose</th><th>Times</th></tr></thead>
                  <tbody>
                    {stats.top_corrections.map((t) => (
                      <tr key={`${t.from}-${t.to}`}><td>{nm(t.from)}</td><td>{nm(t.to)}</td><td>{t.n}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="muted" style={{ marginTop: 14 }}>
            Issues the AI routed on its own that nobody has changed count as correct, so a wrong routing nobody noticed will not show here.
            {stats.history_unknown > 0 && ` ${stats.history_unknown} older decision${stats.history_unknown === 1 ? " was" : "s were"} made before confidence was recorded, so they appear in the totals but not in the confidence figures.`}
          </p>
        </>
      )}
    </>
  );
}
