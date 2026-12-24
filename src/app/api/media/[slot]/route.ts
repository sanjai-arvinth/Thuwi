import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { guarded, type Ctx } from "@/server/http";

/** Custom rank-up sounds. Stored in the DB so they travel with your backups. */
const SLOTS = new Set(["tier", "league"]);
const MAX_BYTES = 3 * 1024 * 1024;

async function slotOf(ctx: Ctx<{ slot: string }>) {
  const { slot } = await ctx.params;
  if (!SLOTS.has(slot)) throw new Error("Unknown sound slot");
  return `sound:${slot}`;
}

export const GET = (_req: Request, ctx: Ctx<{ slot: string }>) =>
  guarded(async () => {
    const row = await db.query.media.findFirst({ where: eq(schema.media.slot, await slotOf(ctx)) });
    if (!row) return NextResponse.json({ error: "No custom sound" }, { status: 404 });
    return new Response(new Uint8Array(row.data), {
      headers: { "content-type": row.mime, "cache-control": "private, max-age=0, must-revalidate" },
    });
  });

export const PUT = (req: Request, ctx: Ctx<{ slot: string }>) =>
  guarded(async () => {
    const slot = await slotOf(ctx);
    const mime = req.headers.get("content-type") ?? "";
    if (!mime.startsWith("audio/")) throw new Error("Pick an audio file (mp3, wav, ogg, m4a)");
    const data = Buffer.from(await req.arrayBuffer());
    if (data.length === 0) throw new Error("Empty file");
    if (data.length > MAX_BYTES) throw new Error("Sound files must be under 3 MB");
    const name = decodeURIComponent(req.headers.get("x-file-name") ?? "sound").slice(0, 120);
    await db
      .insert(schema.media)
      .values({ slot, mime, name, data, updatedAt: Date.now() })
      .onConflictDoUpdate({ target: schema.media.slot, set: { mime, name, data, updatedAt: Date.now() } });
    return NextResponse.json({ ok: true, name });
  }, { writes: true });

export const DELETE = (_req: Request, ctx: Ctx<{ slot: string }>) =>
  guarded(async () => {
    await db.delete(schema.media).where(eq(schema.media.slot, await slotOf(ctx)));
    return NextResponse.json({ ok: true });
  }, { writes: true });
