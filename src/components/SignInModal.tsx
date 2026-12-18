"use client";
import { useEffect, useRef, type MutableRefObject } from "react";
import { createPortal } from "react-dom";
import { ShieldCheck, X } from "lucide-react";
import StaffPortal, { type Tab } from "./StaffPortal";

const FOCUSABLE = "button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]";

/**
 * Official sign-in as a pop-up over the landing page, the same pattern as BizTrack-OS: nobody is sent to another
 * page to log in. It holds the real sign-in (Staff and Admin tabs, plus "Request access" for staff), so the rules
 * are unchanged: the tab is a guide, the database role decides, and a new staff account stays locked until an admin
 * approves it. A successful sign-in sends the person to their dashboard.
 * Esc closes it, Tab stays inside it, the page behind does not scroll, and focus goes back to the button that opened it.
 */
export default function SignInModal({ tab, mode, onClose, returnFocus }: {
  tab: Tab; mode: "in" | "up"; onClose: () => void; returnFocus: MutableRefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab") return;
      const f = Array.from(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const back = returnFocus.current;
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      back?.focus();
    };
  }, [onClose, returnFocus]);

  return createPortal(
    <div className="lp-modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className="lp-modal" role="dialog" aria-modal="true" aria-label="Official sign-in" tabIndex={-1}>
        <div className="lp-modal-head">
          <span className="lp-modal-ic"><ShieldCheck size={18} aria-hidden /></span>
          <b>Official sign-in</b>
          <button type="button" className="lp-modal-x" aria-label="Close" onClick={onClose}><X size={18} aria-hidden /></button>
        </div>
        <div className="lp-modal-body">
          <StaffPortal initialTab={tab} initialMode={mode} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
