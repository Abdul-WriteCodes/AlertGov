"use client";
import { AlertTriangle, Building2, CheckCircle2 } from "lucide-react";
import { CATEGORY_LABELS, type Cluster } from "@/lib/types";
import AgencyIcon from "./AgencyIcon";

export type RuleLite = { category: string; road_type: "federal" | "state" | "local" | null; lgas: string[] | null; agency_code: string; priority: number };
type Agency = { code: string; name: string };

const OWNERS = ["federal", "state", "local"] as const;
const OWNER_LABEL: Record<string, string> = { federal: "Federal government", state: "State government", local: "Local government council", unknown: "Not stated in the report" };
// What a person would call the thing, so the sentences read naturally.
const THING: Record<string, string> = { roads: "road", drainage: "drain" };

function confidenceLevel(c: number | null): { bars: number; label: string; hint: string; color: string } | null {
  if (c === null || c === undefined) return null;
  if (c >= 0.8) return { bars: 3, label: "High", hint: "the system was confident", color: "var(--green, #1f9d6a)" };
  if (c >= 0.6) return { bars: 2, label: "Medium", hint: "probably right, worth a quick look", color: "var(--amber)" };
  return { bars: 1, label: "Low", hint: "check before assigning", color: "var(--red, #e5484d)" };
}

/** One plain sentence on why the system decided, or could not decide, on its own. */
function whyText(issue: Cluster, thing: string): string {
  const f = issue.routing_facts;
  const reason = f?.reason ?? (issue.needs_review ? "low_confidence" : "clear");
  switch (reason) {
    case "ownership_unknown":
      return `The report does not say who owns this ${thing}. Ownership decides which agency is responsible, and a ${thing} can belong to the federal government, the state or the local council.`;
    case "unclassified":
      return "The system could not tell what kind of problem this is from the report, so it did not pick a department.";
    case "no_rule":
      return "No department is set up for this kind of problem in this area.";
    case "low_confidence":
      return "The system found a likely department but was not sure enough to assign it without someone checking.";
    default:
      return f?.rule_note ? `${f.rule_note}.` : "The report clearly matches this department's work.";
  }
}

/**
 * The routing decision in plain words, for the people who have to act on it.
 * `audience` changes the wording: admins decide and can reassign, officers just need to know why it is theirs.
 */
export default function RoutingExplainer({ issue, audience, agencies, rules = [], busy = false, onAssign }: {
  issue: Cluster; audience: "admin" | "officer"; agencies: Agency[]; rules?: RuleLite[]; busy?: boolean; onAssign?: (code: string) => void;
}) {
  const nm = (code: string | null) => (code ? agencies.find((a) => a.code === code)?.name ?? code : "");
  const thing = THING[issue.category] ?? "site";
  const f = issue.routing_facts;
  const undecided = !issue.agency_code;
  const reason = f?.reason ?? (issue.needs_review ? "low_confidence" : "clear");
  // Once a person has decided, the system's confidence no longer matters, and "check before assigning" would be misleading.
  const conf = issue.manually_routed ? null : confidenceLevel(issue.routing_confidence);
  const ownerMatters = reason === "ownership_unknown" || rules.some((r) => r.category === issue.category && r.road_type);
  const ownership = f?.ownership ?? "unknown";
  const suggested = issue.suggested_agency_code;

  // Who to assign to, for each possible owner, straight from the routing rules.
  const guide = OWNERS.map((owner) => {
    const rule = rules
      .filter((r) => r.category === issue.category && r.road_type === owner && (r.lgas === null || (issue.lga !== null && r.lgas.includes(issue.lga))))
      .sort((a, b) => b.priority - a.priority)[0];
    return rule ? { owner, code: rule.agency_code } : null;
  }).filter((g): g is { owner: (typeof OWNERS)[number]; code: string } => g !== null);

  let headline: string;
  let Icon = Building2;
  if (undecided) { headline = "Needs your decision"; Icon = AlertTriangle; }
  else if (issue.manually_routed) { headline = audience === "officer" ? "An admin assigned this to your department" : `Assigned to ${nm(issue.agency_code)} by an admin`; }
  else { headline = audience === "officer" ? "Why this is yours" : `Sent to ${nm(issue.agency_code)} automatically`; Icon = CheckCircle2; }

  const accent = undecided ? "var(--amber)" : "var(--blue)";
  const row = { display: "contents" } as const;
  const dt = { color: "var(--muted)", fontSize: 12, fontWeight: 600 } as const;
  const dd = { margin: 0, minWidth: 0, overflowWrap: "anywhere" } as const;

  return (
    <section aria-label="How this was routed"
      style={{ border: "1px solid var(--line)", borderLeft: `4px solid ${accent}`, borderRadius: 10, padding: "14px 16px", margin: "8px 0 18px", background: "var(--hover, transparent)" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
        {undecided
          ? <Icon size={18} aria-hidden style={{ flex: "none", marginTop: 2, color: accent }} />
          : <AgencyIcon code={issue.agency_code} name={nm(issue.agency_code)} size={16} />}
        <h3 style={{ margin: 0, font: "800 16px/1.3 var(--font-display)", overflowWrap: "anywhere" }}>{headline}</h3>
      </div>

      <dl style={{ display: "grid", gridTemplateColumns: "max-content minmax(0, 1fr)", gap: "7px 14px", margin: "12px 0" }}>
        <div style={row}><dt style={dt}>Problem</dt><dd style={dd}>{CATEGORY_LABELS[issue.category]}</dd></div>
        <div style={row}><dt style={dt}>Place</dt><dd style={dd}>{issue.lga ?? "Area not identified"}</dd></div>
        {ownerMatters && <div style={row}><dt style={dt}>Owner</dt><dd style={dd}>{OWNER_LABEL[ownership] ?? OWNER_LABEL.unknown}</dd></div>}
        {conf && (
          <div style={row}>
            <dt style={dt}>Confidence</dt>
            <dd style={{ ...dd, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
              <span aria-hidden style={{ display: "inline-flex", gap: 3 }}>
                {[1, 2, 3].map((n) => <i key={n} style={{ width: 20, height: 6, borderRadius: 3, background: n <= conf.bars ? conf.color : "var(--line-strong, #cbd5e1)" }} />)}
              </span>
              <span><b>{conf.label}</b> · {conf.hint}</span>
            </dd>
          </div>
        )}
      </dl>

      {issue.manually_routed && audience === "admin" && issue.ai_agency_code && issue.ai_agency_code !== issue.agency_code && (
        <p className="muted" style={{ margin: "0 0 6px" }}>The system had suggested {nm(issue.ai_agency_code)}.</p>
      )}
      {!(issue.manually_routed && !undecided) && (
        <>
          <p style={{ margin: "0 0 4px", fontWeight: 700, fontSize: 13 }}>{undecided ? "Why the system could not decide" : "Why"}</p>
          <p style={{ margin: 0 }}>{whyText(issue, thing)}</p>
        </>
      )}

      {audience === "admin" && undecided && (
        <>
          {suggested && (
            <div style={{ marginTop: 14 }}>
              <p style={{ margin: "0 0 4px", fontWeight: 700, fontSize: 13 }}>What the system suggests</p>
              <p style={{ margin: "0 0 8px" }}>
                <b>{nm(suggested)}</b>{f?.rule_note ? `. ${f.rule_note}.` : "."}
              </p>
              {onAssign && (
                <button type="button" className="primary-btn" disabled={busy} style={{ maxWidth: "100%", textAlign: "center" }} onClick={() => onAssign(suggested)}>
                  Assign to {nm(suggested)}
                </button>
              )}
            </div>
          )}

          <div style={{ marginTop: 14 }}>
            <p style={{ margin: "0 0 6px", fontWeight: 700, fontSize: 13 }}>How to decide</p>
            {reason === "ownership_unknown" && guide.length > 0 ? (
              <>
                <p style={{ margin: "0 0 8px" }}>Find out who owns the {thing}. The complaint and photo below may say. Then assign it:</p>
                {guide.map((g) => (
                  <div key={g.owner} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                    <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>If it is a <b>{g.owner}</b> {thing}: {nm(g.code)}</span>
                    {onAssign && (
                      <button type="button" className="secondary-btn compact" disabled={busy} style={{ maxWidth: "100%" }} onClick={() => onAssign(g.code)}>Assign</button>
                    )}
                  </div>
                ))}
              </>
            ) : (
              <p style={{ margin: 0 }}>Read the complaint below, then choose the department that handles this kind of problem from the list under Action.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
