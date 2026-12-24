import { NextResponse } from "next/server";
import { authFailure, clearMisses, recordMiss, signedIn, throttleKey, throttled } from "@/server/auth-routes";
import { AuthError, logIn } from "@/server/users";

/** Username + password → session cookie. Pulls the newest cloud copy of your data if there is one. */
export async function POST(req: Request) {
  const { username, password } = (await req.json().catch(() => ({}))) as { username?: string; password?: string };
  const key = throttleKey(req, String(username ?? ""));
  const wait = throttled(key);
  if (wait) {
    return NextResponse.json(
      { error: `Too many attempts, so try again in ${wait > 90 ? `${Math.ceil(wait / 60)} minutes` : `${wait} seconds`}.` },
      { status: 429, headers: { "retry-after": String(wait) } },
    );
  }
  try {
    if (!username || !password) throw new AuthError("Enter your username and password");
    const { account, restored } = await logIn(username, password);
    clearMisses(key);
    return signedIn(account, { restored });
  } catch (e) {
    if (e instanceof AuthError && e.status === 401) recordMiss(key);
    return authFailure(e);
  }
}
