import { redirect } from "next/navigation";

/**
 * Sign-in no longer has a page of its own: it opens as a pop-up on the landing page (like BizTrack-OS).
 * This route stays only so old links and bookmarks keep working. /staff?as=admin opens the Admin tab.
 */
export default async function StaffPage({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const sp = await searchParams;
  redirect(sp.as === "admin" ? "/?signin=admin" : "/?signin=staff");
}
