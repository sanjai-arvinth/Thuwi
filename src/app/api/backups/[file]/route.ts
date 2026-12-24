import fs from "node:fs";
import { NextResponse } from "next/server";
import { backupPath } from "@/server/backup";
import { guarded, type Ctx } from "@/server/http";

/** Download one of your backup files. */
export const GET = (_req: Request, ctx: Ctx<{ file: string }>) =>
  guarded(async () => {
    const { file } = await ctx.params;
    const p = backupPath(file);
    if (!fs.existsSync(p)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return new Response(new Uint8Array(fs.readFileSync(p)), {
      headers: { "content-type": "application/gzip", "content-disposition": `attachment; filename="${file}"` },
    });
  });
