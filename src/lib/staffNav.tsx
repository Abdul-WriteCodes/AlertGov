"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

/**
 * The staff sidebar is filled in by whichever dashboard is on screen. The dashboard owns the data and the filters,
 * so it publishes a short list of shortcuts (with live counts); the sidebar only draws them.
 */
export type NavIcon = "list" | "inbox" | "clock" | "alert" | "check" | "review" | "users" | "building" | "dashboard";
export type NavEntry = { id: string; label: string; icon: NavIcon; count?: number; active?: boolean; onSelect: () => void };

const Ctx = createContext<{ entries: NavEntry[]; setEntries: (e: NavEntry[]) => void }>({ entries: [], setEntries: () => {} });

export function StaffNavProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<NavEntry[]>([]);
  const value = useMemo(() => ({ entries, setEntries }), [entries]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStaffNavEntries(): NavEntry[] {
  return useContext(Ctx).entries;
}

/** Call from a dashboard (before any early return). Re-publishes only when what is visible changes. */
export function usePublishNav(entries: NavEntry[]) {
  const { setEntries } = useContext(Ctx);
  const latest = useRef(entries);
  latest.current = entries;
  const sig = JSON.stringify(entries.map((e) => [e.id, e.label, e.icon, e.count, e.active]));
  useEffect(() => { setEntries(latest.current); }, [sig, setEntries]);
  useEffect(() => () => setEntries([]), [setEntries]);
}

/** Fired after a staff request is approved or declined, so the sidebar can refresh its pending badge. */
export const REQUESTS_CHANGED = "alertgov:requests-changed";
