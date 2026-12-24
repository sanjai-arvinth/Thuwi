import { NextResponse } from "next/server";
import { resetEverything } from "@/server/admin";
import { guarded } from "@/server/http";

/** Start fresh (your account only). Requires { "confirm": "RESET" }; a full backup is taken first. */
export const POST = (req: Request) =>
  guarded(
    async () => {
      const { confirm } = (await req.json().catch(() => ({}))) as { confirm?: string };
      if (confirm !== "RESET") throw new Error("Type RESET to confirm");
      return NextResponse.json({ ok: true, ...(await resetEverything()) });
    },
    { writes: true },
  );
