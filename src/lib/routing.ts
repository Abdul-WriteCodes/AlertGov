export type Rule = {
  id: number;
  category: string;
  road_type: "federal" | "state" | "local" | null;
  lgas: string[] | null;
  agency_code: string;
  priority: number;
  rationale: string;
};

/** Why the system did (or did not) decide on its own. Stored as data so screens can explain it in plain words. */
export type RoutingReason = "clear" | "ownership_unknown" | "unclassified" | "no_rule" | "low_confidence";

export type Route = {
  agency: string;
  rationale: string;
  confidence: number;
  uncertain: boolean;
  needsReview: boolean;
  reason: RoutingReason;
  ownership: string;
  ruleNote: string | null;
};

/**
 * Agency Responsibility Resolver. Rules live in the database (jurisdiction_rules),
 * so another state can fork the table without touching code.
 */
export function resolveJurisdiction(
  rules: Rule[],
  i: { category: string; roadHint: string; lga: string | null; aiConfidence: number },
): Route {
  const applicable = rules.filter(
    (r) => (r.road_type === null || r.road_type === i.roadHint) && (r.lgas === null || (i.lga !== null && r.lgas.includes(i.lga))),
  );
  if (!applicable.length) {
    return { agency: "ALERTGOV_TRIAGE", rationale: "No jurisdiction rule matched, so this was sent to human triage.", confidence: 0.2, uncertain: true, needsReview: true, reason: "no_rule", ownership: i.roadHint, ruleNote: null };
  }

  const specificity = (r: Rule) => (r.road_type ? 2 : 0) + (r.lgas ? 1 : 0);
  const best = [...applicable].sort((a, b) => specificity(b) - specificity(a) || b.priority - a.priority)[0];

  let ruleConfidence = best.road_type ? 0.9 : 0.8;
  let uncertain = false;
  let note = "";
  let reason: RoutingReason = "clear";

  // The category has ownership-specific rules, but the reporter did not say who owns the road or drain.
  if (rules.some((r) => r.road_type !== null) && !best.road_type) {
    ruleConfidence = 0.45;
    uncertain = true;
    reason = "ownership_unknown";
    note = " Ownership (federal, state or local) was not stated, so jurisdiction is uncertain and a referral check is needed.";
  }
  if (i.category === "other") {
    ruleConfidence = 0.3;
    uncertain = true;
    reason = "unclassified";
    note = " The report could not be classified.";
  }

  const confidence = Math.round(ruleConfidence * (0.5 + 0.5 * i.aiConfidence) * 100) / 100;
  const rationale =
    `Demo routing, rule #${best.id}: ${best.rationale}. ` +
    `Inputs: category=${i.category}, ownership=${i.roadHint}, LGA=${i.lga ?? "n/a"}.${note}`;

  const needsReview = uncertain || confidence < 0.6 || i.aiConfidence < 0.5;
  if (needsReview && reason === "clear") reason = "low_confidence";
  return { agency: best.agency_code, rationale, confidence, uncertain, needsReview, reason, ownership: i.roadHint, ruleNote: best.rationale };
}
