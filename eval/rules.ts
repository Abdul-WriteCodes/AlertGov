import { resolveJurisdiction, type Rule } from "../src/lib/routing";

const URBAN = ["Ilorin East", "Ilorin South", "Ilorin West"];
const r = (id: number, category: string, road_type: Rule["road_type"], lgas: string[] | null, agency_code: string, rationale: string): Rule =>
  ({ id, category, road_type, lgas, agency_code, priority: 0, rationale });

/** Mirror of supabase/migrations/0002_seed_rules.sql. If you change the rules there, change them here too. */
export const RULES: Rule[] = [
  r(1, "roads", "federal", null, "FERMA", "Federal roads are maintained by the federal agency"),
  r(2, "roads", "state", null, "KWARMA", "State road maintenance"),
  r(3, "roads", "local", null, "LGC", "Local roads fall to the local government council"),
  r(4, "roads", null, null, "KWARMA", "Default for roads when ownership is not stated"),
  r(5, "drainage", "federal", null, "FERMA", "Drainage on federal roads"),
  r(6, "drainage", "state", null, "MOW", "State infrastructure and drainage works"),
  r(7, "drainage", "local", null, "LGC", "Local drains are a council responsibility"),
  r(8, "drainage", null, null, "LGC", "Default for drainage when ownership is not stated"),
  r(9, "waste", null, null, "WASTE", "Refuse collection and illegal dumping"),
  r(10, "water", null, URBAN, "KWWC", "Urban water supply and distribution"),
  r(11, "water", null, null, "RUWASSA", "Rural water supply and sanitation"),
  r(12, "environment", null, null, "KWEPA", "Pollution and environmental hazards"),
  r(13, "local_services", null, null, "LGC", "Streetlights, markets, public conveniences, local services"),
  r(14, "other", null, null, "ALERTGOV_TRIAGE", "Unclassified reports need a human decision"),
];

/** Same decision the live pipeline makes: a department code, or "REVIEW" when it is not confident. */
export function decide(ex: { category: string; road_type_hint: string; confidence: number }, lga: string) {
  const rules = RULES.filter((x) => x.category === ex.category);
  const route = resolveJurisdiction(rules, { category: ex.category, roadHint: ex.road_type_hint, lga, aiConfidence: ex.confidence });
  return { outcome: route.needsReview ? "REVIEW" : route.agency, reason: route.reason, confidence: route.confidence };
}
