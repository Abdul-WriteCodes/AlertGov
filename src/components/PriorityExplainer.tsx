"use client";
import type { Cluster, Factor } from "@/lib/types";

const LEVEL: Record<Cluster["priority_level"], { title: string; meaning: string }> = {
  critical: { title: "Critical", meaning: "Needs action now." },
  high: { title: "High", meaning: "Act soon." },
  medium: { title: "Medium", meaning: "Handle in the normal order." },
  low: { title: "Low", meaning: "Can wait." },
};

const grab = (text: string, re: RegExp): number => Number(text.match(re)?.[1] ?? NaN);

/** Turns one scoring reason into a sentence a person would say. Falls back to the stored detail if it cannot. */
function plain(f: Factor): string {
  switch (f.label) {
    case "Safety risk": {
      const n = grab(f.detail, /level (\d)/);
      if (n >= 3) return "Danger to life is mentioned.";
      if (n === 2) return "People could get hurt.";
      if (n === 1) return "A possible risk to people's safety is mentioned.";
      break;
    }
    case "Public volume": {
      const r = grab(f.detail, /(\d+) report/);
      const a = grab(f.detail, /and (\d+) /);
      if (!Number.isNaN(r)) {
        const more = a > 0 ? `, and ${a} more ${a === 1 ? "person says" : "people say"} they are affected too` : "";
        return `${r} ${r === 1 ? "report" : "reports"} received${more}.`;
      }
      break;
    }
    case "Time unresolved": {
      const d = grab(f.detail, /(\d+) day/);
      if (!Number.isNaN(d)) return d === 1 ? "Still unresolved after 1 day." : `Still unresolved after ${d} days.`;
      break;
    }
    case "Recurrence": {
      const n = grab(f.detail, /(\d+) similar/);
      if (!Number.isNaN(n)) return `Similar problems were reported nearby ${n === 1 ? "once" : `${n} times`} in the last 6 months.`;
      break;
    }
    case "Sensitive site nearby":
      return "A school, hospital, clinic or market is nearby.";
  }
  return f.detail;
}

const strength = (points: number) => (points >= 20 ? { word: "Major", color: "var(--red, #e5484d)" } : points >= 10 ? { word: "Moderate", color: "var(--amber)" } : { word: "Minor", color: "var(--muted)" });

/** Why an issue is rated Critical / High / Medium / Low, without scores or jargon. */
export default function PriorityExplainer({ issue }: { issue: Cluster }) {
  const lvl = LEVEL[issue.priority_level];
  const factors = [...issue.priority_factors].sort((a, b) => b.points - a.points);
  return (
    <section aria-label="Why this urgency">
      <h3>Why it is rated {lvl.title}</h3>
      <p className="muted" style={{ marginTop: 0 }}>{lvl.meaning}{factors.length > 0 && " The system works this out from the reasons below. Use your own judgement too."}</p>
      {factors.length === 0 ? (
        <p>Nothing about this report raises its urgency yet.</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
          {factors.map((f) => {
            const s = strength(f.points);
            return (
              <li key={f.label} style={{ display: "flex", gap: 10, alignItems: "baseline", minWidth: 0 }}>
                <span style={{ flex: "none", minWidth: 72, fontSize: 11, fontWeight: 800, letterSpacing: 0.4, textTransform: "uppercase", color: s.color }}>{s.word}</span>
                <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{plain(f)}</span>
              </li>
            );
          })}
        </ul>
      )}
      <details style={{ marginTop: 10 }}>
        <summary className="muted" style={{ cursor: "pointer" }}>How is this worked out?</summary>
        <p className="muted" style={{ margin: "6px 0 0" }}>
          Each reason adds points, up to 100 in total. Critical is 75 or more, High is 50 to 74, Medium is 25 to 49 and Low is under 25.
          This issue scores {issue.priority_score} out of 100.
        </p>
      </details>
    </section>
  );
}
