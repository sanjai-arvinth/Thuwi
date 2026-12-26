import { z } from "zod";
import { body, idParam, mutate, type Ctx } from "@/server/http";
import { removeReview, updateReview } from "@/server/reviews";

/** `id` is the issue id (one card per issue). */
const Patch = z.object({
  suspended: z.boolean().optional(),
  dueDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const PATCH = (req: Request, ctx: Ctx) =>
  mutate(async () => {
    await updateReview(await idParam(ctx), await body(req, Patch));
    return { ok: true };
  });

export const DELETE = (_req: Request, ctx: Ctx) =>
  mutate(async () => {
    await removeReview(await idParam(ctx));
    return { ok: true };
  });
