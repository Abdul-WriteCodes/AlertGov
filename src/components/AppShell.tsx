"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, Brain, Building2, CheckCircle2, Clock, FilePlus2, FileText, House, Info, Inbox, LayoutDashboard, ListChecks, LogOut, Map as MapIcon, MapPinned, Menu, Plus, UserPlus, X } from "lucide-react";
import { getBrowserClient } from "@/lib/browser";
import { agencyVisual } from "./AgencyIcon";
import { REQUESTS_CHANGED, StaffNavProvider, useStaffNavEntries, type NavIcon } from "@/lib/staffNav";
import { useStaffInfo } from "@/lib/useStaffRole";

type NavItem = { href: string; label: string; icon: typeof MapIcon; also: string[] };

/** Citizens: Home, Public issues, Report a problem. Staff get a different sidebar (see StaffSidebar below). */
const CITIZEN_NAV: NavItem[] = [
  { href: "/", label: "Home", icon: House, also: [] },
  { href: "/issues", label: "Public issues", icon: MapIcon, also: [] },
  { href: "/report", label: "Report a problem", icon: FilePlus2, also: [] },
];

const ICONS: Record<NavIcon, typeof MapIcon> = {
  list: ListChecks, inbox: Inbox, clock: Clock, alert: AlertTriangle, check: CheckCircle2,
  review: ListChecks, users: UserPlus, building: Building2, dashboard: LayoutDashboard,
};

const TITLES: Record<string, string> = {
  "/": "Home", "/issues": "Public issues", "/report": "Report a problem", "/staff": "Official sign-in", "/dept": "Department dashboard", "/admin": "Admin", "/admin/accuracy": "AI accuracy", "/admin/summary": "Summary report", "/admin/requests": "Staff requests", "/dept/summary": "Summary report", "/triage": "Triage queue",
};

/** The frame around every page: dark sidebar, sticky top bar with breadcrumb, content area. Same structure as Hevalx. */
export default function AppShell({ children }: { children: React.ReactNode }) {
  return <StaffNavProvider><Shell>{children}</Shell></StaffNavProvider>;
}

function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const entries = useStaffNavEntries();
  const [open, setOpen] = useState(false);
  const info = useStaffInfo();
  const isAdmin = info?.role === "triage_admin";
  const isStaff = Boolean(info);
  const officerDept = info?.role === "officer" ? info.agency_name ?? info.agency_code : null;
  const staffHome = isAdmin ? "/admin" : "/dept";
  const [pending, setPending] = useState(0); // staff access requests waiting for the admin

  useEffect(() => {
    if (!isAdmin) { setPending(0); return; }
    let live = true;
    const load = () => {
      getBrowserClient().from("staff_requests").select("user_id", { count: "exact", head: true }).eq("status", "pending")
        .then(({ count }) => { if (live) setPending(count ?? 0); });
    };
    load();
    window.addEventListener(REQUESTS_CHANGED, load);
    return () => { live = false; window.removeEventListener(REQUESTS_CHANGED, load); };
  }, [isAdmin, pathname]);

  async function signOut() {
    await getBrowserClient().auth.signOut();
    setOpen(false);
    router.replace("/");
  }

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const isActive = (href: string, also: string[]) =>
    pathname === href || (href !== "/" && pathname.startsWith(href)) || also.some((p) => pathname.startsWith(p));
  const section = isStaff ? "Staff" : pathname === "/" || pathname.startsWith("/issues") || pathname.startsWith("/report") ? "Public" : "Staff";
  const title = TITLES[pathname] ?? "AlertGov";

  // The home page is the landing page: it draws its own full-width nav, sections and footer, so it gets no shell at all.
  if (pathname === "/") return <>{children}</>;

  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <aside className={`sidebar${open ? " sidebar-open" : ""}`} aria-label="Sidebar">
        <div className="sidebar-head">
          <Link href={isStaff ? staffHome : "/"} className="brand">
            <div className="brand-mark"><MapPinned size={21} aria-hidden /></div>
            <div><b>AlertGov</b><span>CITIZEN REPORTS &amp;<br />PUBLIC SERVICE</span></div>
          </Link>
          <button type="button" className="mobile-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        {officerDept && (
          <div style={{ margin: "4px 12px 16px", padding: "12px 14px", borderRadius: 10, background: "var(--amber)", color: "#172235" }} aria-label="Your department">
            <span style={{ display: "block", fontSize: 10, fontWeight: 800, letterSpacing: 1.3, opacity: 0.75 }}>YOUR DEPARTMENT</span>
            <span style={{ display: "flex", alignItems: "flex-start", gap: 9, marginTop: 4 }}>
              {(() => { const { Icon } = agencyVisual(info?.agency_code, officerDept); return <Icon size={20} aria-hidden />; })()}
              <b style={{ font: "800 14px/1.3 var(--font-display)", minWidth: 0, overflowWrap: "anywhere" }}>{officerDept}</b>
            </span>
          </div>
        )}
        {isStaff ? (
          <>
            <div className="nav-label">{isAdmin ? "OVERVIEW" : "MY WORK"}</div>
            <nav aria-label="Work">
              {entries.length === 0 && (
                <Link href={staffHome} className={`nav-item${pathname === staffHome ? " active" : ""}`}>
                  <LayoutDashboard size={18} aria-hidden /><span>{isAdmin ? "Overview" : "My issues"}</span>
                </Link>
              )}
              {entries.map((e) => {
                const Icon = ICONS[e.icon];
                return (
                  <button key={e.id} type="button" className={`nav-item${e.active ? " active" : ""}`} aria-current={e.active ? "true" : undefined}
                    style={{ width: "100%", background: "none", border: 0, textAlign: "left", font: "inherit", cursor: "pointer" }}
                    onClick={() => { e.onSelect(); setOpen(false); }}>
                    <Icon size={18} aria-hidden /><span style={{ flex: 1 }}>{e.label}</span>
                    {e.count !== undefined && (
                      <span aria-label={`${e.count}`} style={{ minWidth: 24, padding: "1px 8px", borderRadius: 999, background: e.active ? "#ffffff30" : "#ffffff1a", fontSize: 12, fontWeight: 700, textAlign: "center" }}>{e.count}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            {isAdmin && (
              <>
                <div className="nav-label">ACCESS</div>
                <nav aria-label="Access">
                  <Link href="/admin/requests" className={`nav-item${pathname.startsWith("/admin/requests") ? " active" : ""}`} aria-current={pathname.startsWith("/admin/requests") ? "page" : undefined}>
                    <UserPlus size={18} aria-hidden /><span style={{ flex: 1 }}>Staff requests</span>
                    {pending > 0 && (
                      <span aria-label={`${pending} pending`} style={{ minWidth: 24, padding: "1px 8px", borderRadius: 999, background: pathname.startsWith("/admin/requests") ? "#ffffff30" : "#ffffff1a", fontSize: 12, fontWeight: 700, textAlign: "center" }}>{pending}</span>
                    )}
                  </Link>
                </nav>
                <div className="nav-label">INSIGHTS</div>
                <nav aria-label="Insights">
                  <Link href="/admin/summary" className={`nav-item${pathname.startsWith("/admin/summary") ? " active" : ""}`} aria-current={pathname.startsWith("/admin/summary") ? "page" : undefined}>
                    <FileText size={18} aria-hidden /><span>Summary report</span>
                  </Link>
                  <Link href="/admin/accuracy" className={`nav-item${pathname.startsWith("/admin/accuracy") ? " active" : ""}`} aria-current={pathname.startsWith("/admin/accuracy") ? "page" : undefined}>
                    <Brain size={18} aria-hidden /><span>AI accuracy</span>
                  </Link>
                </nav>
              </>
            )}
            {!isAdmin && (
              <>
                <div className="nav-label">REPORTS</div>
                <nav aria-label="Reports">
                  <Link href="/dept/summary" className={`nav-item${pathname.startsWith("/dept/summary") ? " active" : ""}`} aria-current={pathname.startsWith("/dept/summary") ? "page" : undefined}>
                    <FileText size={18} aria-hidden /><span>Summary report</span>
                  </Link>
                </nav>
              </>
            )}
          </>
        ) : (
          <div>
            <div className="nav-label">PUBLIC</div>
            <nav aria-label="Main">
              {CITIZEN_NAV.map(({ href, label, icon: Icon, also }) => {
                const on = isActive(href, also);
                return (
                  <Link key={href} href={href} className={`nav-item${on ? " active" : ""}`} aria-current={on ? "page" : undefined}>
                    <Icon size={18} aria-hidden /><span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
        <div className="sidebar-bottom">
          {isStaff && (
            <button type="button" className="nav-item" onClick={signOut}
              style={{ width: "100%", background: "none", border: 0, textAlign: "left", font: "inherit", cursor: "pointer", marginBottom: 10 }}>
              <LogOut size={18} aria-hidden /><span>Sign out{info?.full_name ? ` (${info.full_name})` : isAdmin ? " (admin)" : ""}</span>
            </button>
          )}
          <div className="demo-card">
            <div className="demo-icon"><Info size={17} aria-hidden /></div>
            <b>Demo data</b>
            <p>AlertGov is not connected to any government system. Routing shown here is simulated.</p>
          </div>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <div className="main">
        <header className="topbar">
          <button type="button" className="mobile-menu" onClick={() => setOpen(true)} aria-label={pending > 0 ? `Open menu, ${pending} pending staff ${pending === 1 ? "request" : "requests"}` : "Open menu"} aria-expanded={open}>
            <Menu size={20} />
            {pending > 0 && <span className="menu-dot" aria-hidden>{pending}</span>}
          </button>
          <div className="breadcrumb">{section} <span>/</span> <b>{title}</b></div>
          {!isStaff && pathname !== "/report" && <Link href="/report" className="primary-btn small"><Plus size={16} aria-hidden /> Report a problem</Link>}
        </header>
        <main id="main" className="content">
          {children}
          <div className="footer">© {new Date().getFullYear()} AlertGov <span>Demo data only. Reports are grouped and routed by rules and AI, then checked by people.</span></div>
        </main>
      </div>
    </div>
  );
}
