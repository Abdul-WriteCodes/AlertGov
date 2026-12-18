import { adminClient } from "./supabase";
import { getAI, maskPII, type Extraction } from "./ai";
import { scorePriority } from "./priority";
import { resolveJurisdiction } from "./routing";

const BUCKET = "report-images";
const THRESHOLD = Number(process.env.DEDUP_THRESHOLD ?? 0.6);
const RADIUS_M = Number(process.env.DEDUP_RADIUS_M ?? 250);

/** Understand -> deduplicate -> cluster -> prioritise -> route. Safe to retry. */
export async function processReport(reportId: string): Promise<void> {
  const db = adminClient();
  const { data: r } = await db.from("reports").select("*").eq("id", reportId).single();
  if (!r || r.processing_status === "done") return;
  await db.from("reports").update({ attempts: r.attempts + 1 }).eq("id", reportId);

  try {
    let imageDataUrl: string | null = null;
    if (r.image_path) {
      const { data: blob } = await db.storage.from(BUCKET).download(r.image_path);
      if (blob) {
        const bytes = Buffer.from(await blob.arrayBuffer()).toString("base64");
        imageDataUrl = `data:${blob.type || "image/jpeg"};base64,${bytes}`;
      }
    }

    const ai = getAI();
    const description = maskPII(r.description);
    const ex = await ai.extractReport({ description, landmark: r.landmark, lga: r.lga, imageDataUrl });
    const vector = JSON.stringify(await ai.embedText(`${ex.category}. ${ex.title}. ${description} ${r.landmark ?? ""}`));

    // Geo filter + category filter happen in SQL; then the closest text wins.
    const { data: match } = await db.rpc("find_similar_report", {
      p_lat: r.lat, p_lng: r.lng, p_category: ex.category, p_embedding: vector, p_radius: RADIUS_M,
    });
    const best = Array.isArray(match) ? match[0] : null;
    const merged = Boolean(best && best.similarity >= THRESHOLD);

    let clusterId: string;
    if (merged) {
      clusterId = best.cluster_id;
    } else {
      const { data: c, error } = await db
        .from("clusters")
        .insert({ category: ex.category, title: ex.title, summary: ex.summary, lat: r.lat, lng: r.lng, lga: r.lga })
        .select("id")
        .single();
      if (error || !c) throw new Error(error?.message ?? "cluster insert failed");
      clusterId = c.id;
      await db.from("status_history").insert({ cluster_id: clusterId, to_status: "open", note: "Issue created from first report" });
    }

    await db
      .from("reports")
      .update({
        cluster_id: clusterId,
        category: ex.category,
        language: ex.language,
        extracted: { ...ex, dedup_similarity: best?.similarity ?? null, dedup_merged: merged },
        embedding: vector,
        processing_status: "done",
      })
      .eq("id", reportId);

    // Work out where the issue really is from ALL its reports (accurate pins count more), and how sure we are.
    // This must never fail a report: if the 0008 migration is not applied yet, log it and carry on.
    const { error: locErr } = await db.rpc("refresh_cluster_location", { p_cluster: clusterId });
    if (locErr) console.error("refresh_cluster_location failed (is migration 0008 applied?)", locErr.message);

    await refreshCluster(clusterId);
  } catch (e) {
    console.error("processReport failed", reportId, e);
    await db.from("reports").update({ processing_status: "failed" }).eq("id", reportId);
  }
}

/** Recompute counts, priority and routing for one cluster. */
export async function refreshCluster(clusterId: string): Promise<void> {
  const db = adminClient();
  const { data: c } = await db.from("clusters").select("*").eq("id", clusterId).single();
  if (!c) return;

  const { data: reps } = await db.from("reports").select("extracted").eq("cluster_id", clusterId);
  const { count: affected } = await db
    .from("affected_confirmations")
    .select("cluster_id", { count: "exact", head: true })
    .eq("cluster_id", clusterId);
  const { data: recurrence } = await db.rpc("recurrence_count", {
    p_lat: c.lat, p_lng: c.lng, p_category: c.category, p_exclude: clusterId,
  });

  const ex = ((reps ?? []) as { extracted: Extraction | null }[]).map((x) => x.extracted).filter((x): x is Extraction => Boolean(x));
  const daysOpen = (Date.now() - new Date(c.first_reported_at).getTime()) / 86_400_000;
  const pr = scorePriority({
    safetyLevel: Math.max(0, ...ex.map((e) => e.safety_level ?? 0)),
    nearSensitiveSite: ex.some((e) => e.near_sensitive_site),
    reportCount: reps?.length ?? 0,
    affectedCount: affected ?? 0,
    daysOpen,
    recurrence: Number(recurrence ?? 0),
  });

  const patch: Record<string, unknown> = {
    report_count: reps?.length ?? 0,
    affected_count: affected ?? 0,
    priority_score: pr.score,
    priority_level: pr.level,
    priority_factors: pr.factors,
    updated_at: new Date().toISOString(),
  };

  // Only auto-route while the issue is untouched; humans override after that (and officers' work is never re-routed).
  if (!c.manually_routed && c.status === "open") {
    const { data: rules } = await db.from("jurisdiction_rules").select("*").eq("category", c.category);
    const route = resolveJurisdiction(rules ?? [], {
      category: c.category,
      roadHint: ex.map((e) => e.road_type_hint).find((h) => h && h !== "unknown") ?? "unknown",
      lga: c.lga,
      aiConfidence: ex.length ? ex.reduce((s, e) => s + e.confidence, 0) / ex.length : 0.5,
    });
    // Confident -> the department owns it now. Unsure -> nobody owns it: the guess is only a suggestion
    // for the central admin, so no department sees an issue it was not clearly given.
    const guess = route.agency === "ALERTGOV_TRIAGE" ? null : route.agency;
    Object.assign(patch, {
      agency_code: route.needsReview ? null : guess,
      suggested_agency_code: route.needsReview ? guess : null,
      ai_agency_code: guess,
      ai_was_confident: !route.needsReview, // lets /admin/accuracy tell "AI was sure and wrong" from "AI was unsure"
      routing_rationale: route.rationale,
      routing_facts: { reason: route.reason, ownership: route.ownership, rule_note: route.ruleNote },
      routing_confidence: route.confidence,
      jurisdiction_uncertain: route.uncertain,
      needs_review: route.needsReview,
    });
  }
  await db.from("clusters").update(patch).eq("id", clusterId);
}
