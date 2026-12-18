"use client";
import type { ReactNode } from "react";

/** One agency's numbers on the admin overview. `leading` is its icon. */
export default function AgencyTile({ leading, name, unresolved, complaints, urgent, resolved, on, onClick }: {
  leading: ReactNode; name: string; unresolved: number; complaints: number; urgent: number; resolved: number; on: boolean; onClick: () => void;
}) {
  return (
    <button type="button" className={`agency-tile${on ? " on" : ""}`} aria-pressed={on} onClick={onClick}>
      {/* Icon beside the name when the tile is wide; the name drops under the icon on narrow tiles instead of breaking mid-word. */}
      <span style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "8px 10px", minWidth: 0 }}>
        {leading}
        <span className="agency-name" style={{ flex: "1 1 120px", minWidth: 0, overflowWrap: "break-word", paddingTop: 2 }}>{name}</span>
      </span>
      <b>{unresolved}</b>
      <span className="agency-sub">unresolved · {complaints} complaint{complaints === 1 ? "" : "s"}</span>
      <span className="agency-sub">{urgent} urgent · {resolved} resolved</span>
    </button>
  );
}
