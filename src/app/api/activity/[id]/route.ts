import { idParam, mutate, type Ctx } from "@/server/http";
import { deleteComment } from "@/server/stats";

export const DELETE = (_req: Request, ctx: Ctx) =>
  mutate(async () => {
    await deleteComment(await idParam(ctx));
    return { ok: true };
  });
