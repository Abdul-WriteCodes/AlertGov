import { getCloudflareContext } from "@opennextjs/cloudflare";

export function clientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export async function sha(text: string): Promise<string> {
  const salt = process.env.IP_SALT ?? "dev-salt";
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${text}`));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

/** Passes when Turnstile is not configured (local dev). Enforced when TURNSTILE_SECRET is set. */
export async function verifyTurnstile(token: string | null, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret) return true;
  if (!token) return false;
  const body = new FormData();
  body.set("secret", secret);
  body.set("response", token);
  body.set("remoteip", ip);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  const json = (await res.json()) as { success?: boolean };
  return json.success === true;
}

/** Keep work alive after the response is sent (Workers waitUntil), or just run it in local dev. */
export function runInBackground(task: Promise<unknown>): void {
  const safe = task.catch((e) => console.error("background task failed", e));
  try {
    getCloudflareContext().ctx.waitUntil(safe);
  } catch {
    /* local dev: the promise keeps running in Node */
  }
}

export const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
