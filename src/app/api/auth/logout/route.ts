import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth";
import { updateAccount } from "@/server/accounts";
import { asUser, sessionAccount } from "@/server/session";
import { pushCurrentUser } from "@/server/vault";

/**
 * Log out. Your latest changes are sent to the cloud first (if configured).
 * `{ "everywhere": true }` also signs out every other device.
 */
export async function POST(req: Request) {
  const { everywhere } = (await req.json().catch(() => ({}))) as { everywhere?: boolean };
  const acc = await sessionAccount();
  if (acc) {
    await asUser(acc, () => pushCurrentUser()).catch((e) => console.warn("[thuwi] push on logout:", e instanceof Error ? e.message : e));
    if (everywhere) await updateAccount(acc.id, { bumpSession: true });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
