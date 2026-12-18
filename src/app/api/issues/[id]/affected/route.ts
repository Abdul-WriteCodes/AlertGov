import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";
import { refreshCluster } from "@/lib/pipeline";
import { clientIp, isUuid, sha } from "@/lib/security";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid issue id." }, { status: 400 });

  const db = adminClient();
  const { data: cluster } = await db.from("clusters").select("id,status").eq("id", id).maybeSingle();
  if (!cluster || cluster.status === "resolved") return NextResponse.json({ error: "Issue not found or already resolved." }, { status: 404 });

  const fingerprint = await sha(`${clientIp(req)}:${id}`);
  await db.from("affected_confirmations").upsert({ cluster_id: id, fingerprint }, { onConflict: "cluster_id,fingerprint", ignoreDuplicates: true });
  await refreshCluster(id);
  return NextResponse.json({ ok: true });
}
