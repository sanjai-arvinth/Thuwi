import { z } from "zod";
import { body, mutate } from "@/server/http";
import { addManualTime } from "@/server/timer";

const Manual = z.object({
  issueId: z.number().int().nullable().optional(),
  projectId: z.number().int().nullable().optional(),
  minutes: z.number().min(1).max(600),
});

export const POST = (req: Request) =>
  mutate(async () => ({ data: { ok: true }, events: await addManualTime(await body(req, Manual)) }), true);
