"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { CheckCircle2, CircleAlert, Inbox, Layers } from "lucide-react";
import { getBrowserClient } from "@/lib/browser";
import { CLUSTER_COLS, type Cluster } from "@/lib/types";
import { Empty, IssueCard, MapLegend, MapSkeleton, Metric, Segmented, useRevealInList } from "./ui";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <MapSkeleton height={520} /> });
type Filter = "all" | "unresolved" | "resolved";

export default function IssuesBoard() {
  const [issues, setIssues] = useState<Cluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("unresolved");
  const [selected, setSelected] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const listRef = useRef<HTMLDivElement>(null);
  useRevealInList(listRef, selected);

  useEffect(() => {
    getBrowserClient()
      .from("public_issues")
      .select(CLUSTER_COLS)
      .order("priority_score", { ascending: false })
      .limit(300)
      .then(({ data, error }) => {
        if (error) setError(`Could not load issues: ${error.message}`);
        else setIssues((data ?? []) as Cluster[]);
        setLoading(false);
      });
    try {
      const d: Record<string, boolean> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith("affected:")) d[k.slice(9)] = true;
      }
      setDone(d);
    } catch { /* storage unavailable */ }
  }, []);

  // Unresolved is the default view, so an issue that gets resolved drops off the map. It stays in the Resolved record.
  const shown = useMemo(
    () => issues.filter((i) => (filter === "all" ? true : filter === "resolved" ? i.status === "resolved" : i.status !== "resolved")),
    [issues, filter],
  );
  const points = useMemo(
    () => shown.map((i) => ({ id: i.id, lat: i.lat, lng: i.lng, label: i.title, count: i.report_count, level: i.priority_level })),
    [shown],
  );
  const totalReports = issues.reduce((s, i) => s + i.report_count, 0);
  const open = issues.filter((i) => i.status !== "resolved").length;
  const resolved = issues.length - open;

  async function affected(id: string) {
    const res = await fetch(`/api/issues/${id}/affected`, { method: "POST" });
    if (!res.ok) return;
    try { localStorage.setItem(`affected:${id}`, "1"); } catch { /* ignore */ }
    setDone((d) => ({ ...d, [id]: true }));
    setIssues((l) => l.map((i) => (i.id === id ? { ...i, affected_count: i.affected_count + 1 } : i)));
  }

  return (
    <>
      <section className="metrics-grid" aria-label="Summary">
        <Metric label="Unresolved issues" value={open} sub="still waiting for action" icon={CircleAlert} tone="amber" />
        <Metric label="Reports received" value={totalReports} sub="sent in by citizens" icon={Inbox} tone="blue" />
        <Metric label="Reports per issue" value={issues.length ? (totalReports / issues.length).toFixed(1) : "0"} sub="after similar reports are grouped" icon={Layers} tone="purple" />
        <Metric label="Resolved" value={resolved} sub="kept as a public record" icon={CheckCircle2} tone="green" />
      </section>

      <div className="toolbar">
        <Segmented<Filter> label="Show issues" value={filter} onChange={setFilter}
          options={[{ id: "unresolved", label: "Unresolved" }, { id: "resolved", label: "Resolved" }, { id: "all", label: "All" }]} />
        <span className="result-count">{shown.length} issue{shown.length === 1 ? "" : "s"} shown</span>
      </div>

      {error && <p className="msg err">{error}</p>}
      <div className="board">
        <section className="panel map-panel" aria-label="Issue map">
          <MapView points={points} onSelect={setSelected} selectedId={selected} height={520} />
          <MapLegend />
        </section>
        <div className="issue-scroll" ref={listRef}>
          {loading && <p className="muted">Loading issues…</p>}
          {!loading && !shown.length && (
            <div className="panel"><Empty>No issues here yet. Be the first to <Link className="text-link" href="/report">report a problem</Link>.</Empty></div>
          )}
          {shown.map((i) => (
            <IssueCard key={i.id} issue={i} selected={selected === i.id} onSelect={() => setSelected(i.id)}>
              <p className="issue-counts">
                {i.report_count} report{i.report_count === 1 ? "" : "s"} · {i.affected_count} also affected
                {i.status === "resolved" && ` · resolved ${new Date(i.updated_at).toLocaleDateString()}`}
              </p>
              {i.status !== "resolved" && (
                <button type="button" className="secondary-btn compact" disabled={done[i.id]} onClick={(e) => { e.stopPropagation(); affected(i.id); }}>
                  {done[i.id] ? "Thanks, counted" : "I'm affected too"}
                </button>
              )}
            </IssueCard>
          ))}
        </div>
      </div>
    </>
  );
}
