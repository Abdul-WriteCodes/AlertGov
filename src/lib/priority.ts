import type { Factor } from "./types";

export type PriorityInput = {
  safetyLevel: number; // 0-3, highest across the cluster's reports
  nearSensitiveSite: boolean;
  reportCount: number;
  affectedCount: number;
  daysOpen: number;
  recurrence: number; // other clusters of the same category within 300m in 180 days
};

const SAFETY_POINTS = [0, 8, 22, 40];

/** Deterministic, explainable scoring. Every point is listed as a factor. */
export function scorePriority(i: PriorityInput) {
  const factors: Factor[] = [];
  const add = (label: string, points: number, detail: string) => {
    if (points > 0) factors.push({ label, points, detail });
  };

  add("Safety risk", SAFETY_POINTS[i.safetyLevel] ?? 0, `Safety level ${i.safetyLevel} of 3 from report text`);
  add("Public volume", Math.min(i.reportCount + i.affectedCount, 10) * 2, `${i.reportCount} report(s) and ${i.affectedCount} "affected too" confirmation(s)`);
  add("Time unresolved", Math.round((Math.min(i.daysOpen, 30) / 30) * 15), `Open for ${Math.floor(i.daysOpen)} day(s)`);
  add("Recurrence", Math.min(i.recurrence, 3) * 5, `${i.recurrence} similar issue(s) nearby in the last 180 days`);
  add("Sensitive site nearby", i.nearSensitiveSite ? 10 : 0, "A school, hospital, clinic or market is mentioned nearby");

  const score = Math.min(100, factors.reduce((s, f) => s + f.points, 0));
  const level = score >= 75 ? "critical" : score >= 50 ? "high" : score >= 25 ? "medium" : "low";
  return { score, level, factors };
}
