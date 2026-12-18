import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";
import { processReport } from "@/lib/pipeline";
import { clientIp, isUuid, runInBackground, sha, verifyTurnstile } from "@/lib/security";
import { KWARA_BOUNDS, KWARA_LGAS } from "@/lib/types";

const MAX_IMAGE = 3 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const HOURLY_LIMIT = 10;
const UNVERIFIED_HOURLY_LIMIT = 3; // when the human check could not run on the person's device

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const form = await req.formData();
  const clientId = String(form.get("client_id") ?? "");
  const description = String(form.get("description") ?? "").trim();
  const landmark = String(form.get("landmark") ?? "").trim().slice(0, 200) || null;
  const lga = String(form.get("lga") ?? "");
  const contact = String(form.get("contact") ?? "").trim().slice(0, 120) || null;
  const lat = Number(form.get("lat"));
  const lng = Number(form.get("lng"));
  const image = form.get("image");
  // How the pin was made: "gps" (phone fix), "pin" (placed by hand) or "adjusted" (GPS, then moved by hand).
  // Accuracy is the phone's own estimate in metres and only exists for GPS. Both are optional so old clients still work.
  const srcRaw = String(form.get("loc_source") ?? "");
  const locSource = srcRaw === "gps" || srcRaw === "pin" || srcRaw === "adjusted" ? srcRaw : null;
  const accRaw = Number(form.get("loc_accuracy"));
  const locAccuracy = locSource === "gps" && Number.isFinite(accRaw) && accRaw > 0 ? Math.min(Math.round(accRaw), 100_000) : null;

  if (!isUuid(clientId)) return bad("Invalid report id.");
  if (description.length < 10 || description.length > 2000) return bad("Describe the problem in 10 to 2000 characters.");
  if (!(KWARA_LGAS as readonly string[]).includes(lga)) return bad("Choose a local government area in Kwara State.");
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < KWARA_BOUNDS.minLat || lat > KWARA_BOUNDS.maxLat || lng < KWARA_BOUNDS.minLng || lng > KWARA_BOUNDS.maxLng) {
    return bad("Pin a location inside Kwara State.");
  }
  if (image instanceof File && image.size > 0) {
    if (image.size > MAX_IMAGE) return bad("Photo is too large (3 MB max).");
    if (!IMAGE_TYPES[image.type]) return bad("Photo must be JPEG, PNG or WebP.");
  }

  const ip = clientIp(req);
  // A token is verified when present. If the check could not run (slow networks, unusual browsers),
  // the report is still accepted but under a much tighter rate limit.
  const token = String(form.get("cf-turnstile-response") ?? "") || null;
  if (token && !(await verifyTurnstile(token, ip))) {
    return NextResponse.json({ error: "Verification failed. Please retry." }, { status: 403 });
  }
  const limit = process.env.TURNSTILE_SECRET && !token ? UNVERIFIED_HOURLY_LIMIT : HOURLY_LIMIT;

  const db = adminClient();

  // Idempotency: a retry from the same device returns the existing report.
  const { data: existing } = await db.from("reports").select("id").eq("client_id", clientId).maybeSingle();
  if (existing) return NextResponse.json({ id: existing.id, duplicate: true });

  const ipHash = await sha(ip);
  const since = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await db.from("reports").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
  if ((count ?? 0) >= limit) return NextResponse.json({ error: "Too many reports from this connection. Try again later." }, { status: 429 });

  const base = { client_id: clientId, description, landmark, lga, lat, lng, contact, ip_hash: ipHash };
  let { data: row, error } = await db
    .from("reports")
    .insert({ ...base, loc_source: locSource, loc_accuracy_m: locAccuracy })
    .select("id")
    .single();
  // If the 0008 migration has not been run yet, the new columns do not exist (Postgres 42703, PostgREST PGRST204).
  // Do not lose the citizen's report over that: save it without the accuracy fields and say so in the logs.
  if (error && (error.code === "42703" || error.code === "PGRST204")) {
    console.error("reports.loc_* columns missing: run supabase/migrations/0008_location_accuracy.sql", error.message);
    ({ data: row, error } = await db.from("reports").insert(base).select("id").single());
  }
  if (error || !row) {
    console.error("report insert failed", error);
    return NextResponse.json({ error: `Could not save the report (${error?.code ?? "no row"}).` }, { status: 500 });
  }

  if (image instanceof File && image.size > 0) {
    const path = `${row.id}.${IMAGE_TYPES[image.type]}`;
    const { error: upErr } = await db.storage.from("report-images").upload(path, await image.arrayBuffer(), { contentType: image.type });
    if (upErr) console.error("image upload failed", upErr);
    else await db.from("reports").update({ image_path: path }).eq("id", row.id);
  }

  // The citizen gets a fast response; AI analysis continues in the background.
  runInBackground(processReport(row.id));
  return NextResponse.json({ id: row.id });
}
