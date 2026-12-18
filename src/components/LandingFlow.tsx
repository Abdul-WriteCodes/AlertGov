"use client";
import { useEffect, useState } from "react";
import { Camera, Check, MapPin } from "lucide-react";
import { agencyVisual } from "./AgencyIcon";

/**
 * "AlertGov in one snapshot": the landing page's version of the Hevalx live panel. It replays a SAMPLE report
 * through the real routing rules (see supabase/migrations/0002_seed_rules.sql), so what it shows matches what the
 * app does. Nothing here is a real report, and it is labelled that way on screen.
 */
type Level = "critical" | "high" | "medium" | "low" | "review";
type Sample = {
  tab: string; text: string; lga: string; photo: boolean;
  category: string; level: Level; levelLabel: string; code: string; agency: string; why: string;
};

const SAMPLES: Sample[] = [
  {
    tab: "Blocked drain",
    text: "The drain beside the market is blocked. Water floods the road and the shops after every rain.",
    lga: "Ilorin West", photo: true,
    category: "Drainage and flooding", level: "high", levelLabel: "High",
    code: "LGC", agency: "Local Government Council",
    why: "Six reports about the same drain were grouped into one issue. No road owner was given, so drainage goes to the local council.",
  },
  {
    tab: "No water",
    text: "We have had no water from the tap for five days in our street.",
    lga: "Ilorin West", photo: false,
    category: "Water supply", level: "medium", levelLabel: "Medium",
    code: "KWWC", agency: "Kwara State Water Corporation",
    why: "Ilorin West is an urban area, so water faults go to the state water corporation.",
  },
  {
    tab: "Unclear report",
    text: "Please come and look at the thing near my house. It is getting worse.",
    lga: "Ilorin East", photo: false,
    category: "Other / unclear", level: "review", levelLabel: "Human review",
    code: "ALERTGOV_TRIAGE", agency: "AlertGov human triage",
    why: "The AI was not confident, so a person decides where this report goes instead of guessing.",
  },
];

const STEPS = ["Received", "Routed", "Being worked on", "Resolved"];

export default function LandingFlow() {
  const [tab, setTab] = useState(0);
  const [step, setStep] = useState(1);
  const [paused, setPaused] = useState(false);
  const [picked, setPicked] = useState(false);
  const [still, setStill] = useState(false);
  const s = SAMPLES[tab];
  const { Icon } = agencyVisual(s.code, s.agency);

  // Respect reduced motion: no timers, and show the whole journey at once.
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => { setStill(m.matches); if (m.matches) setStep(3); };
    sync();
    m.addEventListener("change", sync);
    return () => m.removeEventListener("change", sync);
  }, []);

  // Walk the steps, hold on "Resolved", then move to the next sample (unless the visitor picked one themselves).
  useEffect(() => {
    if (still || paused) return;
    const hold = step === 3;
    const id = setTimeout(() => {
      if (!hold) setStep((n) => n + 1);
      else if (picked) setStep(0);
      else { setTab((t) => (t + 1) % SAMPLES.length); setStep(0); }
    }, hold ? 2800 : 1500);
    return () => clearTimeout(id);
  }, [step, tab, paused, picked, still]);

  return (
    <div
      className="fl"
      role="region"
      aria-label="A sample report moving through AlertGov"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false); }}
    >
      <div className="fl-top">
        <span className="fl-live"><i aria-hidden />Sample report · demo data</span>
        <span className="fl-where">{s.lga}, Kwara State</span>
      </div>

      <div className="fl-tabs">
        {SAMPLES.map((x, i) => (
          <button key={x.tab} type="button" aria-pressed={i === tab} onClick={() => { setTab(i); setPicked(true); setStep(1); }}>{x.tab}</button>
        ))}
      </div>

      <div className="fl-msg">
        <span className="fl-label">CITIZEN REPORT</span>
        <p className="fl-quote">&ldquo;{s.text}&rdquo;</p>
        <div className="fl-meta">
          <span><MapPin size={13} aria-hidden /> Pinned on the map</span>
          {s.photo && <span><Camera size={13} aria-hidden /> Photo attached</span>}
        </div>
      </div>

      <div className="fl-ai">AI reads, groups and routes it</div>

      <div className="fl-metrics" key={tab}>
        <div><span className="k">Category</span><b>{s.category}</b></div>
        <div><span className="k">Priority</span><b><span className={`fl-pri ${s.level}`}>{s.levelLabel}</span></b></div>
        <div><span className="k">Routed to</span><b><Icon size={16} aria-hidden />{s.agency}</b></div>
      </div>

      <p className="fl-why">{s.why}</p>

      <ol className="fl-steps" aria-label="Progress of the report">
        {STEPS.map((label, i) => (
          <li key={label} className={i <= step ? "on" : undefined} aria-current={i === step ? "step" : undefined}>
            <span className="fl-dot">{i <= step && <Check size={13} strokeWidth={3} aria-hidden />}</span>
            {label}
          </li>
        ))}
      </ol>

      <p className="fl-foot">For illustration only. Not a real report, and AlertGov is not connected to any government system.</p>
    </div>
  );
}
