import { NextResponse } from "next/server";
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/auth";
import type { Account } from "./accounts";
import { AuthError } from "./users";

/**
 * In-memory throttle against password guessing:
 *  - per IP + username: 5 misses → locked for 1 minute (doubling up to 15 minutes)
 *  - per IP overall: 20 misses in 15 minutes → locked for 15 minutes (stops spraying many usernames)
 */
interface Strike {
  n: number;
  until: number;
  first: number;
}
const perUser = new Map<string, Strike>();
const perIp = new Map<string, Strike>();
const IP_WINDOW = 15 * 60_000;

/** The real client: Cloudflare puts it in CF-Connecting-IP; other proxies in X-Forwarded-For. */
export function clientIp(req: Request) {
  return (
    req.headers.get("cf-connecting-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "local"
  );
}

export function throttleKey(req: Request, username: string) {
  return `${clientIp(req)}|${username.trim().toLowerCase()}`;
}

/** Seconds until this key may try again, or 0. */
export function throttled(key: string) {
  const now = Date.now();
  const ip = key.split("|")[0];
  const wait = Math.max(perUser.get(key)?.until ?? 0, perIp.get(ip)?.until ?? 0) - now;
  return wait > 0 ? Math.ceil(wait / 1000) : 0;
}

export function recordMiss(key: string) {
  const now = Date.now();
  const u = perUser.get(key) ?? { n: 0, until: 0, first: now };
  u.n += 1;
  if (u.n >= 5) u.until = now + Math.min(60_000 * 2 ** (u.n - 5), 15 * 60_000);
  perUser.set(key, u);

  const ipKey = key.split("|")[0];
  let ip = perIp.get(ipKey);
  if (!ip || now - ip.first > IP_WINDOW) ip = { n: 0, until: 0, first: now };
  ip.n += 1;
  if (ip.n >= 20) ip.until = now + IP_WINDOW;
  perIp.set(ipKey, ip);

  // Keep the maps small.
  if (perUser.size > 5000) for (const [k, v] of perUser) if (v.until < now && now - v.first > IP_WINDOW) perUser.delete(k);
  if (perIp.size > 5000) for (const [k, v] of perIp) if (v.until < now && now - v.first > IP_WINDOW) perIp.delete(k);
}

export const clearMisses = (key: string) => perUser.delete(key);

/** A JSON response that also signs the user in. */
export function signedIn(acc: Account, extra: Record<string, unknown> = {}) {
  const res = NextResponse.json({ ok: true, username: acc.username, ...extra });
  res.cookies.set(SESSION_COOKIE, createSessionToken(acc.id, acc.sessionVersion), sessionCookieOptions());
  return res;
}

export function authFailure(e: unknown) {
  if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error("[auth]", e);
  return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
}
