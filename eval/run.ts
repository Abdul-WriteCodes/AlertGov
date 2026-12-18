// Evaluation runner: sends every test report through the SAME AI step and routing rules AlertGov uses,
// then marks the answers against eval/cases.ts and writes a report to eval/results/<label>.md
//
// Run:  OPENAI_API_KEY=sk-... EVAL_LABEL=baseline npx tsx eval/run.ts
// Needs only an OpenAI key. It does not touch Supabase or your live data.
import { mkdirSync, writeFileSync } from "node:fs";
import { getAI, maskPII, type Extraction } from "../src/lib/ai";
import { CASES, type Case } from "./cases";
import { decide } from "./rules";

type Kind = "correct" | "over_cautious" | "confidently_wrong";
type Row = { c: Case; ex: Extraction | null; got: string | null; kind: Kind | null; error?: string };

const MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
const LABEL = process.env.EVAL_LABEL || "baseline";
const slug = LABEL.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "run";
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "n/a");
const cell = (s: string) => s.replace(/\|/g, "/").replace(/\n/g, " ");

function classify(expected: string, got: string): Kind {
  if (got === expected) return "correct";
  if (got === "REVIEW") return "over_cautious"; // expected a department, AI asked a human: safe mistake
  return "confidently_wrong"; // AI sent it to the wrong department, or guessed when it should have asked
}

async function evaluate(c: Case): Promise<Row> {
  const ai = getAI();
  let lastErr = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const ex = await ai.extractReport({ description: maskPII(c.text), landmark: null, lga: c.lga, imageDataUrl: null });
      const got = decide(ex, c.lga).outcome;
      return { c, ex, got, kind: classify(c.expected, got) };
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  return { c, ex: null, got: null, kind: null, error: lastErr };
}

async function pool<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
        process.stdout.write(".");
      }
    }),
  );
  process.stdout.write("\n");
  return out;
}

function summarise(rows: Row[]) {
  const ok = rows.filter((r) => r.ex);
  const n = ok.length;
  const catRight = ok.filter((r) => r.ex!.category === r.c.category).length;
  const own = ok.filter((r) => r.c.category === "roads" || r.c.category === "drainage");
  const ownRight = own.filter((r) => r.ex!.road_type_hint === r.c.owner).length;
  const routeRight = ok.filter((r) => r.kind === "correct").length;
  const shouldReview = ok.filter((r) => r.c.expected === "REVIEW");
  const reviewCaught = shouldReview.filter((r) => r.got === "REVIEW").length;
  const shouldAuto = ok.filter((r) => r.c.expected !== "REVIEW");
  const autoRight = shouldAuto.filter((r) => r.got === r.c.expected).length;
  const overCautious = ok.filter((r) => r.kind === "over_cautious").length;
  const confWrong = ok.filter((r) => r.kind === "confidently_wrong").length;
  const urgent = ok.filter((r) => r.c.urgent !== undefined);
  const urgentRight = urgent.filter((r) => (r.ex!.safety_level >= 2) === r.c.urgent).length;
  return { n, catRight, own, ownRight, routeRight, shouldReview, reviewCaught, shouldAuto, autoRight, overCautious, confWrong, urgent, urgentRight };
}

async function main() {
  if (!process.env.OPENAI_API_KEY) {
    console.error("OPENAI_API_KEY is missing. Add it as an environment variable (or a GitHub secret).");
    process.exit(1);
  }
  console.log(`Evaluating ${CASES.length} reports with ${MODEL} (label: ${LABEL})`);
  const rows = await pool(CASES, 4, evaluate);
  const s = summarise(rows);
  const failedCalls = rows.filter((r) => !r.ex);

  const md: string[] = [];
  md.push(`# AlertGov AI evaluation: ${LABEL}`);
  md.push(`Model: \`${MODEL}\` | Date: ${new Date().toISOString().slice(0, 10)} | Test reports: ${CASES.length} (${s.n} scored${failedCalls.length ? `, ${failedCalls.length} failed to run` : ""})`);
  md.push("");
  md.push("## Headline numbers");
  md.push("| Measure | Result | What it means |");
  md.push("|---|---|---|");
  md.push(`| Routing correct | **${pct(s.routeRight, s.n)}** (${s.routeRight}/${s.n}) | Ended in the right place: the right department, or human review when it should be |`);
  md.push(`| Category correct | ${pct(s.catRight, s.n)} (${s.catRight}/${s.n}) | The AI understood what kind of problem it is |`);
  md.push(`| Road/drain owner read correctly | ${pct(s.ownRight, s.own.length)} (${s.ownRight}/${s.own.length}) | Federal, state, local or "not stated" |`);
  md.push(`| Vague reports sent to a human | ${pct(s.reviewCaught, s.shouldReview.length)} (${s.reviewCaught}/${s.shouldReview.length}) | It asked for help instead of guessing |`);
  md.push(`| Clear reports routed by itself correctly | ${pct(s.autoRight, s.shouldAuto.length)} (${s.autoRight}/${s.shouldAuto.length}) | No human needed |`);
  md.push(`| **Confidently wrong** | **${s.confWrong}** | Sent to the wrong department, or guessed when it should have asked. The mistake that matters most |`);
  md.push(`| Too cautious | ${s.overCautious} | Sent a clear report to a human. Safe, but costs staff time |`);
  md.push(`| Danger spotted | ${pct(s.urgentRight, s.urgent.length)} (${s.urgentRight}/${s.urgent.length}) | Urgent reports given safety level 2 or 3, vague ones not |`);
  md.push("");
  md.push("## By language");
  md.push("| Language | Reports | Category correct | Routing correct |");
  md.push("|---|---|---|---|");
  for (const [code, name] of [["en", "English"], ["pcm", "Pidgin"], ["yo", "Yoruba"], ["ha", "Hausa"]] as const) {
    const g = rows.filter((r) => r.c.lang === code && r.ex);
    md.push(`| ${name} | ${g.length} | ${pct(g.filter((r) => r.ex!.category === r.c.category).length, g.length)} | ${pct(g.filter((r) => r.kind === "correct").length, g.length)} |`);
  }
  md.push("");
  const wrong = rows.filter((r) => r.ex && (r.kind !== "correct" || r.ex.category !== r.c.category));
  md.push(`## Where it went wrong (${wrong.length})`);
  if (!wrong.length) md.push("Nothing. Every report was categorised and routed as expected.");
  else {
    md.push("| ID | Report | Expected | Got | AI category (correct) | AI owner (correct) | AI confidence |");
    md.push("|---|---|---|---|---|---|---|");
    for (const r of wrong) {
      md.push(`| ${r.c.id} | ${cell(r.c.text.slice(0, 70))}${r.c.text.length > 70 ? "…" : ""} | ${r.c.expected} | ${r.got} (${r.kind}) | ${r.ex!.category} (${r.c.category}) | ${r.ex!.road_type_hint} (${r.c.owner}) | ${r.ex!.confidence.toFixed(2)} |`);
    }
  }
  if (failedCalls.length) {
    md.push("");
    md.push("## Reports that could not be run");
    for (const r of failedCalls) md.push(`- ${r.c.id}: ${cell(r.error ?? "unknown error")}`);
  }
  md.push("");
  md.push("## What this does not measure");
  md.push("Duplicate merging, the priority score, the map and the citizen/staff screens. This tests the AI's reading of each report and the routing rules that follow it. The labels are written by the project author; Yoruba and Hausa cases should be checked by native speakers.");

  mkdirSync("eval/results", { recursive: true });
  writeFileSync(`eval/results/${slug}.md`, md.join("\n") + "\n");
  writeFileSync(`eval/results/${slug}.json`, JSON.stringify({ label: LABEL, model: MODEL, rows: rows.map((r) => ({ id: r.c.id, expected: r.c.expected, got: r.got, kind: r.kind, extraction: r.ex, error: r.error })) }, null, 2));

  console.log(md.slice(0, 14).join("\n"));
  console.log(`\nFull report: eval/results/${slug}.md`);
}

main();
