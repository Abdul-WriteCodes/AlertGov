"use client";
import { useEffect, useState } from "react";
import { getBrowserClient } from "./browser";

export type StaffRole = "triage_admin" | "officer" | null;
export type StaffInfo = { role: "triage_admin" | "officer"; agency_code: string | null; agency_name: string | null; full_name: string | null };

/**
 * Who is signed in: their role, department (name and code) and, for officers, the name they signed up with.
 * null = signed out, or an account with no staff profile yet. undefined = still being worked out,
 * so screens can wait instead of flashing the wrong page.
 */
export function useStaffInfo(): StaffInfo | null | undefined {
  const [info, setInfo] = useState<StaffInfo | null | undefined>(undefined);

  useEffect(() => {
    const sb = getBrowserClient();
    let live = true;
    const load = async (signedIn: boolean) => {
      if (!signedIn) { if (live) setInfo(null); return; }
      const { data } = await sb.from("profiles").select("role,agency_code,agencies(name)").maybeSingle();
      if (!data) { if (live) setInfo(null); return; }
      const row = data as unknown as { role: StaffInfo["role"]; agency_code: string | null; agencies: { name: string } | { name: string }[] | null };
      const ag = Array.isArray(row.agencies) ? row.agencies[0] : row.agencies;
      let fullName: string | null = null;
      if (row.role === "officer") {
        const { data: r } = await sb.from("staff_requests").select("full_name").maybeSingle();
        fullName = (r as { full_name: string | null } | null)?.full_name || null;
      }
      if (live) setInfo({ role: row.role, agency_code: row.agency_code, agency_name: ag?.name ?? null, full_name: fullName });
    };
    sb.auth.getSession().then(({ data }) => load(Boolean(data.session)));
    // Deferred: supabase-js can deadlock if another request is awaited inside this callback.
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => { setTimeout(() => void load(Boolean(s)), 0); });
    return () => { live = false; sub.subscription.unsubscribe(); };
  }, []);

  return info;
}

export function useStaffRole(): StaffRole | undefined {
  const info = useStaffInfo();
  return info === undefined ? undefined : info?.role ?? null;
}
