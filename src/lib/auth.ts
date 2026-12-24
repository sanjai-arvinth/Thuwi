/**
 * Signed session cookies. Server-only (Node): used by the proxy and route handlers.
 *
 * Token = base64url({ u: userId, v: sessionVersion, e: expiresAt }) + "." + HMAC-SHA256.
 * The proxy checks the signature and expiry; route handlers also check `v` against the
 * account, so "change password" / "log out everywhere" revoke old cookies at once.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { dataDir } from "./data-dir";

export const SESSION_COOKIE = "thuwi_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

let cached: string | null = null;

/**
 * AUTH_SECRET if set, otherwise a random secret generated once and kept in the data
 * folder (so nobody has to invent one, and it survives restarts and upgrades).
 */
export function authSecret() {
  if (cached) return cached;
  const env = process.env.AUTH_SECRET;
  if (env && env.length >= 16 && env !== "replace-with-a-long-random-string") return (cached = env);
  const file = path.join(dataDir(), ".auth-secret");
  try {
    cached = fs.readFileSync(file, "utf8").trim();
    if (cached.length >= 32) return cached;
  } catch {}
  fs.mkdirSync(dataDir(), { recursive: true });
  const fresh = crypto.randomBytes(32).toString("hex");
  try {
    fs.writeFileSync(file, fresh, { flag: "wx", mode: 0o600 });
    cached = fresh;
  } catch {
    cached = fs.readFileSync(file, "utf8").trim(); // someone else created it first
  }
  return cached;
}

const sign = (payload: string) => crypto.createHmac("sha256", authSecret()).update(`thuwi:${payload}`).digest("base64url");

export interface SessionClaims {
  u: number;
  v: number;
  e: number;
}

export function createSessionToken(userId: number, sessionVersion: number) {
  const payload = Buffer.from(JSON.stringify({ u: userId, v: sessionVersion, e: Date.now() + SESSION_MAX_AGE * 1000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined): SessionClaims | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const c = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionClaims;
    if (!Number.isInteger(c.u) || !Number.isInteger(c.v) || !(c.e > Date.now())) return null;
    return c;
  } catch {
    return null;
  }
}

export const sessionCookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.COOKIE_SECURE === "true",
  path: "/",
  maxAge: SESSION_MAX_AGE,
});
