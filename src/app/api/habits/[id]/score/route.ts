import { z } from "zod";
import { body, idParam, mutate, type Ctx } from "@/server/http";
import { scoreHabit } from "@/server/habits";

const Score = z.object({ direction: z.enum(["up", "down"]) });

export const POST = (req: Request, ctx: Ctx) =>
  mutate(async () => {
    const id = await idParam(ctx);
    const { direction } = await body(req, Score);
    return { data: { ok: true }, events: await scoreHabit(id, direction) };
  }, true);
