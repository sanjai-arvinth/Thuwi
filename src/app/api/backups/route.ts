import { NextResponse } from "next/server";
import { backupStatus, createBackup } from "@/server/backup";
import { guarded } from "@/server/http";

export const GET = () => guarded(async () => NextResponse.json(await backupStatus()));

/** Back up now: a snapshot of your current data → backup folder (and the cloud, if configured). */
export const POST = () =>
  guarded(async () => {
    const backup = await createBackup("manual");
    return NextResponse.json({ backup, status: await backupStatus() });
  });
