import { z } from "zod";
import { body, mutate, read } from "@/server/http";
import { getTimer, timerAction } from "@/server/timer";

export const GET = () => read(async () => ({ timer: await getTimer(), serverNow: Date.now() }));

const Action = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    issueId: z.number().int().nullable().optional(),
    issueIds: z.array(z.number().int()).max(20).optional(),
    projectId: z.number().int().nullable().optional(),
    mode: z.enum(["stopwatch", "pomodoro"]).optional(),
    focusMin: z.number().int().min(1).max(180).optional(),
    breakMin: z.number().int().min(1).max(60).optional(),
    note: z.string().max(2000).optional(),
  }),
  z.object({ action: z.literal("set_issues"), issueIds: z.array(z.number().int()).max(20) }),
  z.object({ action: z.literal("set_note"), note: z.string().max(2000) }),
  z.object({ action: z.literal("pause") }),
  z.object({ action: z.literal("resume") }),
  z.object({ action: z.literal("stop") }),
  z.object({ action: z.literal("discard") }),
  z.object({ action: z.literal("complete_phase") }),
]);

export const POST = (req: Request) =>
  mutate(async () => {
    const { timer, events } = await timerAction(await body(req, Action));
    return { data: { timer, serverNow: Date.now() }, events };
  }, true);
