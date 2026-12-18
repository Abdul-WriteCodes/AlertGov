"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/browser";
import StaffAuth from "./StaffAuth";
import { Segmented } from "./ui";

export type Tab = "staff" | "admin";

/**
 * One sign-in screen with a Staff tab and an Admin tab. The tab is only a guide: what a person can
 * see is decided by their role in the database. If someone picks the wrong tab they are signed out
 * with a clear message instead of landing on a page that is not theirs.
 */
export default function StaffPortal({ initialTab = "staff", initialMode = "in" }: { initialTab?: Tab; initialMode?: "in" | "up" }) {
  const sb = getBrowserClient();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  // `enforce` is the tab the person just signed in on. It is null for someone who was already signed in.
  const route = useCallback(async (enforce: Tab | null) => {
    const { data } = await sb.from("profiles").select("role").maybeSingle();
    const role = (data as { role: string } | null)?.role ?? null;
    const isAdmin = role === "triage_admin";
    let wrong: string | null = null;
    if (enforce === "admin" && !isAdmin) wrong = "This is not an admin account. Use the Staff tab.";
    if (enforce === "staff" && isAdmin) wrong = "This is an admin account. Use the Admin tab.";
    if (wrong) {
      await sb.auth.signOut();
      setNotice(wrong);
      setChecking(false);
      return;
    }
    // No staff profile yet: the department page explains that the request is waiting for approval.
    router.replace(isAdmin ? "/admin" : "/dept");
  }, [sb, router]);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => {
      if (data.session) void route(null);
      else setChecking(false);
    });
  }, [sb, route]);

  if (checking) return <p className="muted">Loading…</p>;

  return (
    <>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}>
        <Segmented<Tab> label="Who is signing in" value={tab} onChange={(t) => { setTab(t); setNotice(null); }}
          options={[{ id: "staff", label: "Staff" }, { id: "admin", label: "Admin" }]} />
      </div>
      {notice && <p className="msg err" role="alert" style={{ maxWidth: 400, margin: "16px auto 0" }}>{notice}</p>}
      <StaffAuth key={tab} bare initialMode={tab === initialTab ? initialMode : "in"} eyebrow={tab === "admin" ? "ADMIN" : "STAFF"} idPrefix={tab === "admin" ? "pa" : "ps"} allowSignup={tab === "staff"} onSignedIn={() => { setNotice(null); void route(tab); }} />
    </>
  );
}
