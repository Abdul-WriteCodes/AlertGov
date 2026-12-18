export const CATEGORIES = ["roads", "drainage", "waste", "water", "environment", "local_services", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  roads: "Roads and public infrastructure",
  drainage: "Drainage and flooding",
  waste: "Waste and sanitation",
  water: "Water supply",
  environment: "Environmental hazards",
  local_services: "Local-government services",
  other: "Other / unclear",
};

export const STATUSES = ["open", "triaged", "in_progress", "resolved", "referred"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
  open: "Open",
  triaged: "Acknowledged",
  in_progress: "Being worked on",
  resolved: "Resolved",
  referred: "Passed on",
};

/** What each status means, for staff. */
export const STATUS_HELP: Record<Status, string> = {
  open: "Reported. No one has picked it up yet.",
  triaged: "Seen and assigned to a department.",
  in_progress: "Work to fix it has started.",
  resolved: "Fixed or closed. It stays on record.",
  referred: "Handed to another agency that is responsible for it.",
};

export const KWARA_LGAS = [
  "Asa", "Baruten", "Edu", "Ekiti", "Ifelodun", "Ilorin East", "Ilorin South", "Ilorin West",
  "Irepodun", "Isin", "Kaiama", "Moro", "Offa", "Oke Ero", "Oyun", "Pategi",
] as const;

export type Factor = { label: string; points: number; detail: string };

export type Cluster = {
  id: string;
  category: Category;
  title: string;
  summary: string;
  lat: number;
  lng: number;
  lga: string | null;
  status: Status;
  report_count: number;
  affected_count: number;
  priority_score: number;
  priority_level: "critical" | "high" | "medium" | "low";
  priority_factors: Factor[];
  agency_code: string | null;
  routing_rationale: string | null;
  routing_confidence: number | null;
  jurisdiction_uncertain: boolean;
  needs_review: boolean;
  /** Set while a human still has to confirm: the AI's best guess. agency_code stays null until then. */
  /** Why the system decided or did not, as data (see RoutingExplainer). Null on issues from before this was recorded. */
  routing_facts: { reason: string; ownership: string; rule_note: string | null } | null;
  /** True once a person (not the system) chose the department. */
  manually_routed: boolean;
  /** "The true spot is within this many metres of the dot." Null on public data and on issues from before it was recorded. */
  loc_radius_m: number | null;
  suggested_agency_code: string | null;
  /** What the AI picked first. Differs from agency_code when an admin corrected it. */
  ai_agency_code: string | null;
  first_reported_at: string;
  updated_at: string;
};

export const CLUSTER_COLS =
  "id,category,title,summary,lat,lng,lga,status,report_count,affected_count,priority_score,priority_level,priority_factors,agency_code,routing_rationale,routing_confidence,jurisdiction_uncertain,needs_review,suggested_agency_code,ai_agency_code,routing_facts,manually_routed,loc_radius_m,first_reported_at,updated_at";

// Rough bounding box for Kwara State, used to reject obviously wrong coordinates.
export const KWARA_BOUNDS = { minLat: 7.7, maxLat: 10.0, minLng: 2.7, maxLng: 6.1 };
export const ILORIN_CENTER = { lat: 8.4966, lng: 4.5421 };
