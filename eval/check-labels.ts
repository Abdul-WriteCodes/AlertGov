// Free, offline checks. No API key needed. Run: npx tsx eval/check-labels.ts
// 1. Every test case's "expected" answer agrees with the routing rules when the AI reads the report perfectly.
// 2. Basic sanity checks on the priority score.
import { CASES } from "./cases";
import { decide } from "./rules";
import { KWARA_LGAS } from "../src/lib/types";
import { scorePriority } from "../src/lib/priority";

let failures = 0;
const fail = (msg: string) => { failures++; console.log("FAIL:", msg); };
const ok = (cond: boolean, msg: string) => { if (!cond) fail(msg); };

// --- 1. labels
const ids = new Set<string>();
for (const c of CASES) {
  ok(!ids.has(c.id), `duplicate id ${c.id}`);
  ids.add(c.id);
  ok((KWARA_LGAS as readonly string[]).includes(c.lga), `${c.id}: "${c.lga}" is not a Kwara LGA`);
  const d = decide({ category: c.category, road_type_hint: c.owner, confidence: 0.9 }, c.lga);
  ok(d.outcome === c.expected, `${c.id}: label says ${c.expected} but the rules give ${d.outcome} (${d.reason})`);
}
const byLang: Record<string, number> = {};
for (const c of CASES) byLang[c.lang] = (byLang[c.lang] ?? 0) + 1;
console.log(`${CASES.length} cases`, byLang, `| ${CASES.filter((c) => c.expected === "REVIEW").length} should go to human review`);

// --- 2. priority sanity
const none = scorePriority({ safetyLevel: 0, nearSensitiveSite: false, reportCount: 0, affectedCount: 0, daysOpen: 0, recurrence: 0 });
ok(none.score === 0 && none.level === "low", "empty input should score 0 / low");
const max = scorePriority({ safetyLevel: 3, nearSensitiveSite: true, reportCount: 20, affectedCount: 20, daysOpen: 90, recurrence: 9 });
ok(max.score === 100 && max.level === "critical", "worst case should be capped at 100 / critical");
const low = scorePriority({ safetyLevel: 1, nearSensitiveSite: false, reportCount: 1, affectedCount: 0, daysOpen: 0, recurrence: 0 });
const mid = scorePriority({ safetyLevel: 3, nearSensitiveSite: false, reportCount: 1, affectedCount: 0, daysOpen: 0, recurrence: 0 });
ok(mid.score > low.score, "higher safety level should score higher");
console.log("priority examples: one report, immediate danger ->", mid.score, mid.level, "| one report, minor ->", low.score, low.level);

console.log(failures ? `\n${failures} problem(s) found` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
