"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, FilePlus2, LayoutDashboard, ShieldCheck } from "lucide-react";
import { useStaffInfo } from "@/lib/useStaffRole";
import SignInModal from "./SignInModal";
import type { Tab } from "./StaffPortal";

/**
 * The only parts of the landing page that depend on who is signed in. Everything else is server-rendered.
 * Rule from the role model: citizens never see the Department button, and staff (officers and admins) never see
 * "Report a problem". The server HTML and the first client render show the citizen view; a signed-in staff
 * member sees it swap to "Open dashboard" as soon as the session check finishes.
 * The check runs once here and is shared, so the three buttons below do not each query Supabase.
 */
type Mode = "in" | "up";
const Ctx = createContext<{ isStaff: boolean; home: string; openSignIn: (mode?: Mode) => void }>({ isStaff: false, home: "/dept", openSignIn: () => {} });

export function LandingSession({ children }: { children: ReactNode }) {
  const info = useStaffInfo();
  const isStaff = Boolean(info);
  const home = info?.role === "triage_admin" ? "/admin" : "/dept";
  const [modal, setModal] = useState<{ tab: Tab; mode: Mode } | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const openSignIn = useCallback((mode: Mode = "in") => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setModal({ tab: "staff", mode });
  }, []);
  const close = useCallback(() => setModal(null), []);

  // Old /staff links redirect here as /?signin=staff or /?signin=admin: open the pop-up, then tidy the address bar.
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("signin");
    if (q === "staff" || q === "admin") { setModal({ tab: q, mode: "in" }); history.replaceState(null, "", "/"); }
  }, []);

  const value = useMemo(() => ({ isStaff, home, openSignIn }), [isStaff, home, openSignIn]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {modal && <SignInModal tab={modal.tab} mode={modal.mode} onClose={close} returnFocus={returnFocus} />}
    </Ctx.Provider>
  );
}

/** Top-right buttons in the landing nav. */
export function NavActions() {
  const { isStaff, home, openSignIn } = useContext(Ctx);
  return (
    <div className="lp-nav-cta">
      {isStaff ? (
        <Link href={home} className="lp-btn solid small">Open dashboard</Link>
      ) : (
        <>
          <button type="button" className="lp-btn ghost small" onClick={() => openSignIn()}><span className="lp-long">Official sign-in</span><span className="lp-short">Sign in</span></button>
          <Link href="/report" className="lp-btn amber small"><span className="lp-long">Report a problem</span><span className="lp-short">Report</span></Link>
        </>
      )}
    </div>
  );
}

/** The two front doors: For citizens, and For official use. Staff only get the second one, pointed at their dashboard. */
export function Doors() {
  const { isStaff, home, openSignIn } = useContext(Ctx);
  // On narrow screens the two cards share one slot and this switch picks which one shows. Wide screens show both.
  const [side, setSide] = useState<"cit" | "off">("cit");

  const official = isStaff ? (
    <section className="lp-door off" aria-labelledby="door-off">
      <div className="lp-door-ic"><LayoutDashboard size={26} aria-hidden /></div>
      <span className="lp-eyebrow">FOR OFFICIAL USE</span>
      <h2 id="door-off">You are signed in</h2>
      <p>Go back to your dashboard to see the issues routed to you.</p>
      <Link href={home} className="lp-btn solid block">Open dashboard <ArrowRight size={16} aria-hidden /></Link>
    </section>
  ) : (
    <section className="lp-door off" aria-labelledby="door-off">
      <div className="lp-door-ic"><ShieldCheck size={26} aria-hidden /></div>
      <span className="lp-eyebrow">FOR OFFICIAL USE</span>
      <h2 id="door-off">Staff and admin sign-in</h2>
      <p>Department staff see only the issues routed to their department. Government admins see every report on a map and can correct any routing.</p>
      <button type="button" className="lp-btn solid block" onClick={() => openSignIn()}>Official sign-in <ArrowRight size={16} aria-hidden /></button>
      <button type="button" className="lp-link" onClick={() => openSignIn("up")}>New staff? Request access</button>
    </section>
  );

  if (isStaff) return <div className="lp-doors one">{official}</div>;

  return (
    <>
    <div className="lp-divider">Choose your path</div>
    <div className="lp-toggle" role="group" aria-label="Who are you?">
      <button type="button" aria-pressed={side === "cit"} onClick={() => setSide("cit")}>Citizens</button>
      <button type="button" aria-pressed={side === "off"} onClick={() => setSide("off")}>Official use</button>
    </div>
    <div className="lp-doors" data-side={side}>
      <section className="lp-door cit" aria-labelledby="door-cit">
        <div className="lp-door-ic"><FilePlus2 size={26} aria-hidden /></div>
        <span className="lp-eyebrow">FOR CITIZENS</span>
        <h2 id="door-cit">Report an issue or incident</h2>
        <p>Describe the problem, add a photo and drop a pin on the map. About a minute, and no account needed.</p>
        <Link href="/report" className="lp-btn amber block">Report an issue <ArrowRight size={16} aria-hidden /></Link>
        <Link href="/issues" className="lp-link">See what is being fixed</Link>
      </section>
      {official}
    </div>
    </>
  );
}

/** Actions under "For departments". Staff get their dashboard; everyone else gets the existing request-access and sign-in pop-up. */
export function DeptCta() {
  const { isStaff, home, openSignIn } = useContext(Ctx);
  return (
    <div className="lp-dept-cta">
      {isStaff ? (
        <Link href={home} className="lp-btn solid">Open dashboard <ArrowRight size={16} aria-hidden /></Link>
      ) : (
        <>
          <button type="button" className="lp-btn solid" onClick={() => openSignIn("up")}>Request department access <ArrowRight size={16} aria-hidden /></button>
          <button type="button" className="lp-btn ghost" onClick={() => openSignIn()}>Official sign-in</button>
        </>
      )}
    </div>
  );
}

/** Button under the FAQ. Citizens only. */
export function FaqCta() {
  const { isStaff } = useContext(Ctx);
  if (isStaff) return null;
  return (
    <div className="lp-faq-cta">
      <Link href="/report" className="lp-btn amber">Report an issue <ArrowRight size={16} aria-hidden /></Link>
    </div>
  );
}
