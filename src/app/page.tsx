import Link from "next/link";
import { Camera, EyeOff, FileText, History, Lock, MapPin, MapPinned, UserCheck, UserX } from "lucide-react";
import { DeptCta, Doors, FaqCta, LandingSession, NavActions } from "@/components/LandingClient";
import LandingFlow from "@/components/LandingFlow";
import "@/components/landing.css";

export const metadata = {
  title: "AlertGov: report public problems in Kwara State",
  description: "Report a broken road, a blocked drain or a water fault in Kwara State and follow it until it is fixed. An independent civic platform that routes each report to the right department.",
};

/** Same questions feed the FAQ on the page and the FAQPage structured data, so they can never drift apart. */
const FAQS = [
  {
    q: "Is AlertGov connected to the government?",
    a: "No. AlertGov uses a controlled demo dataset and simulated routing. It does not claim any government adoption or partnership, and no real department receives your report.",
  },
  {
    q: "Do I need an account to report a problem?",
    a: "No. Open the report page, describe the problem, add a photo if you can and drop a pin on the map. It works on a weak connection too.",
  },
  {
    q: "What happens to my report and my details?",
    a: "The public sees a short summary of the problem, where it is and its status. They do not see your original wording, your photo or who reported it. A phone number or email is optional and is never shown publicly, and department screens do not display it. Photos can only be opened by the department handling the issue and by admins.",
  },
  {
    q: "How does AlertGov decide where a report goes?",
    a: "It reads the report, groups it with others about the same problem, sets a priority and routes it to the department that looks after that kind of issue. When it cannot tell with confidence, a person reviews it instead of a guess, and a central admin can reassign any report that was routed wrongly.",
  },
  {
    q: "Who can see the staff dashboards?",
    a: "Approved staff only. Department staff see just the issues routed to their own department. Government admins see every report. Signing up for staff access does not grant anything until an admin approves it.",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

const TOOLS = [
  {
    title: "Pin it on the map",
    text: "Drop a pin so the right team knows exactly where to go",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <ellipse cx="24" cy="43" rx="9" ry="2.2" className="ic-thin" />
        <path d="M24 41C24 41 11 29.5 11 19.5a13 13 0 0 1 26 0C37 29.5 24 41 24 41Z" />
        <circle cx="24" cy="19.5" r="5" className="ic-beacon" />
      </svg>
    ),
  },
  {
    title: "Works on a weak connection",
    text: "Your report is kept on your phone until it can be sent",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <rect x="13" y="5" width="22" height="38" rx="4" />
        <path d="M19 32v-3M24 32v-7M29 32V21" className="ic-green" />
        <circle cx="24" cy="38" r="1.8" className="ic-beacon" />
        <path d="M21 10h6" className="ic-thin" />
      </svg>
    ),
  },
];

const STEPS = [
  {
    title: "Report it",
    text: "Describe the problem, add a photo and drop a pin.",
    tag: "Citizens",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <path d="M10 6h20l8 8v28H10Z" />
        <path d="M30 6v8h8" className="ic-thin" />
        <path d="M16 26h16M16 32h11" className="ic-thin" />
        <circle cx="17" cy="16" r="3" className="ic-beacon" />
      </svg>
    ),
  },
  {
    title: "AI sorts and groups",
    text: "It classifies the report, groups repeats of the same problem and sets a priority.",
    tag: "AI + rules",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <circle cx="10" cy="11" r="4" />
        <circle cx="10" cy="24" r="4" />
        <circle cx="10" cy="37" r="4" />
        <path d="M15 11h8l9 13M15 24h17M15 37h8l9-13" className="ic-thin" />
        <circle cx="38" cy="24" r="5" className="ic-beacon" />
      </svg>
    ),
  },
  {
    title: "Sent to the right team",
    text: "The issue is routed to a department. If the AI is unsure, a person decides.",
    tag: "Departments",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <path d="M6 20L24 8l18 12Z" />
        <path d="M11 24v13M19.5 24v13M28.5 24v13M37 24v13" className="ic-thin" />
        <path d="M6 42h36" />
        <circle cx="24" cy="15.5" r="2.6" className="ic-beacon" />
      </svg>
    ),
  },
  {
    title: "Fixed and on record",
    text: "When it is resolved it clears from the map, and the record stays public.",
    tag: "Everyone",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <circle cx="24" cy="25" r="16" />
        <path d="M15.5 25.5l6.5 6.5L33.5 18" className="ic-green" />
        <circle cx="38" cy="9" r="3.5" className="ic-beacon" />
      </svg>
    ),
  },
];

/** "For departments": each point describes something the app already does. */
const DEPT_POINTS = [
  { title: "Only your issues", text: "Each department sees just the issues routed to it. An admin approves every staff account.", Icon: Lock },
  { title: "A summary you can share", text: "New, open and resolved issues, the oldest open problem and the busiest areas, ready to download as a PDF.", Icon: FileText },
  { title: "People stay in charge", text: "When the AI is not sure, a person decides where a report goes. An admin can correct any routing.", Icon: UserCheck },
  { title: "A clear record", text: "Every status change is written down with a note, and resolved issues stay on the public record.", Icon: History },
];

/** "What happens to your report": each point is enforced by the database rules, not just promised. */
const PRIVACY_POINTS = [
  { title: "No account needed", text: "You do not sign up or give your name to report a problem.", Icon: UserX },
  { title: "Your details stay private", text: "A phone or email is optional and is never shown publicly. Department screens do not display it.", Icon: EyeOff },
  { title: "Photos are private", text: "Only the department handling the issue, and admins, can open your photo.", Icon: Camera },
  { title: "The public sees the problem, not you", text: "The public record shows a short summary, the location and the status. Not your wording, and not who reported it.", Icon: MapPin },
];

const chips = [
  { href: "#how", label: "Report in a minute" },
  { href: "#features", label: "Pin it on the map" },
  { href: "#snapshot", label: "Smart routing" },
  { href: "/issues", label: "Follow progress" },
];

/** The front door. Citizens and officials each get their own clear path. */
export default function Home() {
  return (
    <LandingSession>
      <div className="lp">
        <a className="skip" href="#main">Skip to content</a>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

        <div className="lp-bar">
          <div className="lp-wrap">
            <nav className="lp-nav" aria-label="Main">
              <Link href="/" className="lp-logo"><span className="lp-logo-tile"><MapPinned size={19} aria-hidden /></span>AlertGov</Link>
              <div className="lp-links"><a href="#how">How it works</a><a href="#snapshot">Example</a><a href="#departments">For departments</a><a href="#faq">FAQ</a></div>
              <NavActions />
            </nav>
          </div>
        </div>

        <main id="main">
          <div className="lp-wrap">
            <header className="lp-hero">
              <p className="lp-pill"><i aria-hidden="true" />Independent civic platform · Kwara State</p>
              <h1>Report a public problem. See it <span className="lp-hl">get fixed.</span></h1>
              <p className="lp-lead">
                A broken road, a blocked drain, a water fault: report it, and the right department gets it.
                You can follow every step.
              </p>
              <ul className="lp-chips" aria-label="What AlertGov does">
                {chips.map((c) => <li key={c.label}><Link href={c.href}>{c.label}</Link></li>)}
              </ul>
            </header>
          </div>

        <section className="lp-sec tight" id="how" aria-labelledby="how-h">
          <div className="lp-wrap">
            <h2 className="lp-h2" id="how-h">How AlertGov works</h2>
            <p className="lp-sub">From a citizen&rsquo;s report to a fixed problem in four steps.</p>
            <ol className="lp-steps">
              {STEPS.map((s, k) => (
                <li key={s.title}>
                  <div className="lp-ic">{s.icon}<span className="lp-n" aria-hidden="true">{k + 1}</span></div>
                  <div className="lp-body">
                    <b>{s.title}</b>
                    <p>{s.text}</p>
                    <span className="lp-tag">{s.tag}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="lp-wrap">
          <div className="lp-start" id="start">
            <Doors />
            <p className="lp-note">
              Free to use. Demo data only: AlertGov is not connected to any government system.
            </p>
          </div>
        </div>

        <section className="lp-sec" id="features" aria-labelledby="feat-h">
          <div className="lp-wrap">
            <h2 className="lp-h2" id="feat-h">Made for real streets, real phones</h2>
            <ul className="lp-tools">
              {TOOLS.map((t) => (
                <li key={t.title}>
                  <span className="lp-ic">{t.icon}</span>
                  <div className="lp-body">
                    <b>{t.title}</b>
                    <small>{t.text}</small>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>


        <section className="lp-sec lp-snap" id="snapshot" aria-labelledby="snap-h">
          <div className="lp-wrap">
            <h2 className="lp-h2" id="snap-h">AlertGov in one snapshot</h2>
            <p className="lp-sub">Watch a sample report get read, grouped, routed and resolved.</p>
            <LandingFlow />
          </div>
        </section>


        <section className="lp-dept" id="departments" aria-labelledby="dept-h">
          <div className="lp-wrap">
            <span className="lp-eyebrow">FOR DEPARTMENTS</span>
            <h2 className="lp-h2" id="dept-h">Built for the teams who fix things</h2>
            <p className="lp-sub">Everything an officer needs to see what is theirs, act on it and show the result.</p>
            <ul className="lp-cards">
              {DEPT_POINTS.map(({ title, text, Icon }) => (
                <li key={title}>
                  <span className="lp-card-ic"><Icon size={22} aria-hidden /></span>
                  <div><b>{title}</b><p>{text}</p></div>
                </li>
              ))}
            </ul>
            <DeptCta />
            <p className="lp-dept-note">Demo data only. Staff accounts need an admin&rsquo;s approval.</p>
          </div>
        </section>

        <section className="lp-sec lp-privacy" id="privacy" aria-labelledby="priv-h">
          <div className="lp-wrap">
            <h2 className="lp-h2" id="priv-h">What happens to your report</h2>
            <p className="lp-sub">You can report without an account, and your details are not shown to the public.</p>
            <ul className="lp-trust">
              {PRIVACY_POINTS.map(({ title, text, Icon }) => (
                <li key={title}>
                  <span className="lp-card-ic"><Icon size={22} aria-hidden /></span>
                  <b>{title}</b>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lp-wrap lp-faq" id="faq" aria-labelledby="faq-h">
          <h2 className="lp-h2" id="faq-h">Questions, answered</h2>
                    <div className="lp-faq-list">
            {FAQS.map((f) => (
              <details key={f.q} className="lp-faq-item"><summary>{f.q}</summary><p>{f.a}</p></details>
            ))}
          </div>
          <FaqCta />
        </section>
        </main>

        <div className="lp-wrap">
          <footer className="lp-foot">
            <span>© {new Date().getFullYear()} AlertGov</span>
            <span>Demo data only. Reports are routed by rules and AI, then checked by people.</span>
          </footer>
        </div>
      </div>
    </LandingSession>
  );
}
