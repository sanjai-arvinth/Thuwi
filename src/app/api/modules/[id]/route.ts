import { z } from "zod";
import { body, idParam, mutate, type Ctx } from "@/server/http";
import { deleteModule, updateModule } from "@/server/issues";

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const Patch = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(20000).optional(),
  startDay: Day.nullable().optional(),
  targetDay: Day.nullable().optional(),
  sortOrder: z.number().optional(),
});

export const PATCH = (req: Request, ctx: Ctx) => mutate(async () => updateModule(await idParam(ctx), await body(req, Patch)));

export const DELETE = (_req: Request, ctx: Ctx) =>
  mutate(async () => {
    await deleteModule(await idParam(ctx));
    return { ok: true };
  });
