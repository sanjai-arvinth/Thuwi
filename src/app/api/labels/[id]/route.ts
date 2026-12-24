import { idParam, mutate, type Ctx } from "@/server/http";
import { deleteLabel } from "@/server/issues";

export const DELETE = (_req: Request, ctx: Ctx) =>
  mutate(async () => {
    await deleteLabel(await idParam(ctx));
    return { ok: true };
  });
