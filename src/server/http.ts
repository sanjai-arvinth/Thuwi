import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import type { GameEvent } from "@/lib/types";
import { playerDTO } from "./game";
import { markDirty, withUser } from "./session";

export type Ctx<P extends Record<string, string> = { id: string }> = { params: Promise<P> };

function fail(e: unknown) {
  const message = e instanceof Error ? e.message : String(e);
  if (process.env.NODE_ENV !== "production") console.error("[api]", e);
  return NextResponse.json({ error: message }, { status: 400 });
}

/** Wrap a read handler (runs as the signed-in user). */
export function read<T>(fn: () => Promise<T>) {
  return withUser(async () => {
    try {
      return NextResponse.json(await fn());
    } catch (e) {
      return fail(e);
    }
  });
}

/** Wrap a mutation: always returns { data, events, player } so the client can play juice. */
export function mutate<T>(fn: () => Promise<{ data: T; events?: GameEvent[] } | T>, wrapped = false) {
  return withUser(async (acc) => {
    try {
      const r = await fn();
      markDirty(acc.id);
      const { data, events } = wrapped
        ? (r as { data: T; events?: GameEvent[] })
        : { data: r as T, events: [] as GameEvent[] };
      return NextResponse.json({ data, events: events ?? [], player: await playerDTO() });
    } catch (e) {
      return fail(e);
    }
  });
}

/** Wrap a handler that builds its own Response (downloads, uploads…). Errors → 400 JSON. */
export function guarded(fn: (accountId: number) => Promise<Response>, opts: { writes?: boolean } = {}) {
  return withUser(async (acc) => {
    try {
      const res = await fn(acc.id);
      if (opts.writes && res.ok) markDirty(acc.id);
      return res;
    } catch (e) {
      return fail(e);
    }
  });
}

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const json = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new Error(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  return parsed.data;
}

export async function idParam(ctx: Ctx) {
  const { id } = await ctx.params;
  const n = Number(id);
  if (!Number.isFinite(n)) throw new Error("Invalid id");
  return n;
}
