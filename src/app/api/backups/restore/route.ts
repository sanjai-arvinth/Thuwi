import fs from "node:fs";
import { NextResponse } from "next/server";
import { backupPath, backupStatus, restoreBackup } from "@/server/backup";
import { guarded } from "@/server/http";

/**
 * Restore. JSON `{ "file": "thuwi-….db.gz" }` (one of your backups), `{ "latest": true }`
 * (your newest backup), or the raw bytes of a backup file you uploaded.
 */
export const POST = (req: Request) =>
  guarded(
    async () => {
      const type = req.headers.get("content-type") ?? "";
      let data: Buffer;
      if (type.includes("application/json")) {
        const { file, latest } = (await req.json()) as { file?: string; latest?: boolean };
        let name = file;
        if (latest) {
          name = (await backupStatus()).backups[0]?.file;
          if (!name) throw new Error("No backups yet, so click Back up now first");
        }
        data = fs.readFileSync(backupPath(String(name)));
      } else {
        data = Buffer.from(await req.arrayBuffer());
        if (data.length > 200 * 1024 * 1024) throw new Error("Backup too large");
      }
      await restoreBackup(data);
      return NextResponse.json({ ok: true, status: await backupStatus() });
    },
    { writes: true },
  );
