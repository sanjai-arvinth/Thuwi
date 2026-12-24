import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { runAsUser, type Scope } from "@/db";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { getAccount, type Account } from "./accounts";
import { migrateCurrentUser } from "./migrate";

/** The account behind this request's cookie, or null. */
export async function sessionAccount(): Promise<Account | null> {
  const claims = verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  const acc = await getAccount(claims.u);
  return acc && acc.sessionVersion === claims.v ? acc : null;
}

export const scopeOf = (a: Pick<Account, "id" | "username">): Scope => ({ userId: a.id, username: a.username });

/** Run `fn` with that user's database (migrated) as `db`. */
export async function asUser<T>(a: Pick<Account, "id" | "username">, fn: () => Promise<T>): Promise<T> {
  return runAsUser(scopeOf(a), async () => {
    await migrateCurrentUser();
    return fn();
  });
}

/** Wrap a route handler: 401 without a valid session, otherwise run as that user. */
export async function withUser(fn: (account: Account) => Promise<Response>): Promise<Response> {
  const acc = await sessionAccount();
  if (!acc) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return asUser(acc, () => fn(acc));
}

// ─── Dirty tracking for cloud sync ─────────────────────────────────────────

const g = globalThis as unknown as { __thuwiDirty?: Set<number> };
const dirty = (g.__thuwiDirty ??= new Set());

/** Something changed for this user: the next sync tick pushes it to the cloud. */
export function markDirty(userId: number) {
  dirty.add(userId);
}

export function takeDirty(): number[] {
  const ids = [...dirty];
  dirty.clear();
  return ids;
}
