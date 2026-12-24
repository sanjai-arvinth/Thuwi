import { z } from "zod";
import { body, idParam, mutate, type Ctx } from "@/server/http";
import { deleteReward, updateReward } from "@/server/habits";

const Patch = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  cost: z.number().int().min(1).max(100000).optional(),
  icon: z.string().max(8).optional(),
  notes: z.string().max(1000).optional(),
});

export const PATCH = (req: Request, ctx: Ctx) =>
  mutate(async () => updateReward(await idParam(ctx), await body(req, Patch)));

export const DELETE = (_req: Request, ctx: Ctx) =>
  mutate(async () => {
    await deleteReward(await idParam(ctx));
    return { ok: true };
  });
