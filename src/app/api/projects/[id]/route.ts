import { z } from "zod";
import { body, idParam, mutate, type Ctx } from "@/server/http";
import { deleteProject, updateProject } from "@/server/issues";

const Patch = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().max(20000).optional(),
  color: z.string().max(20).optional(),
  icon: z.string().max(4).optional(),
  archived: z.boolean().optional(),
});

export const PATCH = (req: Request, ctx: Ctx) =>
  mutate(async () => updateProject(await idParam(ctx), await body(req, Patch)));

export const DELETE = (_req: Request, ctx: Ctx) =>
  mutate(async () => {
    await deleteProject(await idParam(ctx));
    return { ok: true };
  });
