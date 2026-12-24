import { NextResponse } from "next/server";
import { dayKey } from "@/lib/day";
import { exportAll } from "@/server/admin";
import { guarded } from "@/server/http";

/** Everything as one JSON file — readable, portable, diffable. */
export const GET = () =>
  guarded(async () => {
    const data = await exportAll();
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "content-type": "application/json",
        "content-disposition": `attachment; filename="thuwi-export-${dayKey()}.json"`,
      },
    });
  });
