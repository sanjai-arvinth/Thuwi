import { NextResponse } from "next/server";
import { z } from "zod";
import { backupStatus } from "@/server/backup";
import { body, guarded } from "@/server/http";
import { cloudEnabled, pullCurrentUser, pushCurrentUser, syncCurrentUser } from "@/server/vault";

const Action = z.object({ action: z.enum(["sync", "push", "pull"]).default("sync") });

/** Cloud vault: sync (pull if another device changed it, else push), push (upload now), pull (restore cloud copy). */
export const POST = (req: Request) =>
  guarded(async () => {
    if (!cloudEnabled()) throw new Error("No cloud storage configured (see README → Cloud backup & sync)");
    const { action } = await body(req, Action);
    const result =
      action === "push" ? await pushCurrentUser({ force: true }) : action === "pull" ? await pullCurrentUser({ force: true }) : await syncCurrentUser();
    return NextResponse.json({ ok: true, result, status: await backupStatus() });
  });
