import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";
import { processReport } from "@/lib/pipeline";

// Retries reports stuck in pending/failed (e.g. OpenAI was down).
// Call it from a Cloudflare cron trigger or any scheduler with the x-cron-secret header.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("x-cron-secret") !== secret) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const db = adminClient();
  const { data } = await db
    .from("reports")
    .select("id")
    .in("processing_status", ["pending", "failed"])
    .lt("attempts", 5)
    .order("created_at")
    .limit(10);

  for (const r of data ?? []) await processReport(r.id);
  return NextResponse.json({ processed: data?.length ?? 0 });
}
