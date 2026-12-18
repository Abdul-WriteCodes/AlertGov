"use client";
import { useEffect, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { Building2, Inbox, type LucideIcon } from "lucide-react";
import AgencyIcon from "./AgencyIcon";
import { CATEGORY_LABELS, STATUS_LABELS, type Cluster, type Status } from "@/lib/types";

/** Small building blocks shared by the public, staff and admin screens, so they all look the same. */

export type RepRow = { id: string; description: string; landmark: string | null; language: string | null; image_path: string | null; created_at: string; url?: string };
export type Hist = { id: number; to_status: Status; note: string | null; created_at: string };

export function Metric({ label, value, sub, icon: Icon, tone = "blue" }: {
  label: string; value: ReactNode; sub: string; icon: LucideIcon; tone?: "blue" | "green" | "amber" | "red" | "purple";
}) {
  return (
    <div className="metric-card">
      <div className="metric-top"><span>{label}</span><div className={`metric-icon ${tone}`}><Icon size={17} aria-hidden /></div></div>
      <strong>{value}</strong>
      <small>{sub}</small>
    </div>
  );
}

export function StatusPill({ status }: { status: Status }) {
  return <span className={`pill s-${status}`}>{STATUS_LABELS[status]}</span>;
}

export function PriorityPill({ level }: { level: Cluster["priority_level"] }) {
  return <span className={`pill p-${level}`}>{level}</span>;
}

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" className={value === o.id ? "on" : ""} aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon: Icon = Inbox, children }: { icon?: LucideIcon; children: ReactNode }) {
  return <div className="empty"><Icon size={24} aria-hidden /><p>{children}</p></div>;
}

const LEVELS = ["critical", "high", "medium", "low"] as const;
export function MapLegend() {
  return (
    <div className="legend" aria-label="Map key">
      {LEVELS.map((l) => <span key={l}><i className={`dot p-${l}`} />{l}</span>)}
      <span className="legend-note">Bigger dot = more reports</span>
    </div>
  );
}

export function MapSkeleton({ height }: { height: number }) {
  return <div className="map-box" style={{ ["--h" as string]: `${height}px` }} aria-hidden />;
}

/** One issue in a list. `showReview` is for staff screens only: the public never sees internal triage flags. */
export function IssueCard({ issue, selected, onSelect, agency, agencyCode, showReview = false, children }: {
  issue: Cluster; selected: boolean; onSelect: () => void; agency?: string; agencyCode?: string | null; showReview?: boolean; children?: ReactNode;
}) {
  const key = (e: KeyboardEvent) => {
    // only react to keys pressed on the card itself, not on a button inside it
    if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onSelect(); }
  };
  return (
    <article id={`issue-${issue.id}`} className={`issue-card ${issue.priority_level}${selected ? " sel" : ""}`}
      onClick={onSelect} onKeyDown={key} tabIndex={0} aria-current={selected || undefined}>
      <div className="issue-top"><h3>{issue.title}</h3><PriorityPill level={issue.priority_level} /></div>
      <div className="issue-meta">
        <StatusPill status={issue.status} />
        <span>{CATEGORY_LABELS[issue.category]}</span>
        {issue.lga && <span>{issue.lga}</span>}
        {showReview && issue.needs_review && <span className="pill review">Needs a decision</span>}
      </div>
      {agency && <p className="issue-agency">{agencyCode ? <AgencyIcon code={agencyCode} name={agency} size={14} /> : <Building2 size={14} aria-hidden />} {agency}</p>}
      {children}
    </article>
  );
}

/** When a pin on the map is picked, bring its card into view inside the list, without scrolling the whole page. */
export function useRevealInList(box: RefObject<HTMLElement | null>, id: string | null) {
  useEffect(() => {
    const list = box.current;
    const card = id ? document.getElementById(`issue-${id}`) : null;
    if (!list || !card || !list.contains(card)) return;
    const top = card.offsetTop, bottom = top + card.offsetHeight;
    if (top < list.scrollTop || bottom > list.scrollTop + list.clientHeight) list.scrollTo({ top: Math.max(0, top - 8), behavior: "smooth" });
  }, [box, id]);
}

export function Complaints({ reports }: { reports: RepRow[] }) {
  if (!reports.length) return <p className="muted">Loading complaints…</p>;
  return (
    <ul className="complaints">
      {reports.map((r) => (
        <li key={r.id}>
          <p>{r.description}</p>
          <span className="muted">{r.landmark ?? "No landmark"} · {r.language ?? "?"} · {new Date(r.created_at).toLocaleDateString()}</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {r.url && <img className="photo" src={r.url} alt="Complaint photo" />}
        </li>
      ))}
    </ul>
  );
}

export function HistoryList({ history }: { history: Hist[] }) {
  if (!history.length) return <p className="muted">No changes yet.</p>;
  return (
    <ol className="history">
      {history.map((h) => (
        <li key={h.id}>
          <StatusPill status={h.to_status} />{h.note && <span className="note">{h.note}</span>}
          <time dateTime={h.created_at}>{new Date(h.created_at).toLocaleString()}</time>
        </li>
      ))}
    </ol>
  );
}

export function SignInCard({ eyebrow, title, idPrefix, email, password, onEmail, onPassword, onSubmit, error }: {
  eyebrow: string; title: string; idPrefix: string; email: string; password: string;
  onEmail: (v: string) => void; onPassword: (v: string) => void; onSubmit: (e: React.FormEvent) => void; error: string | null;
}) {
  return (
    <form onSubmit={onSubmit} className="panel auth-card">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      <div className="field"><label htmlFor={`${idPrefix}e`}>Email</label><input id={`${idPrefix}e`} type="email" value={email} onChange={(e) => onEmail(e.target.value)} autoComplete="username" /></div>
      <div className="field"><label htmlFor={`${idPrefix}p`}>Password</label><input id={`${idPrefix}p`} type="password" value={password} onChange={(e) => onPassword(e.target.value)} autoComplete="current-password" /></div>
      {error && <p className="msg err">{error}</p>}
      <button className="primary-btn" type="submit">Sign in</button>
    </form>
  );
}
