import { z } from "zod";
import { DIFFICULTIES } from "@/lib/constants";
import { body, idParam, mutate, type Ctx } from "@/server/http";
import { deleteHabit, updateHabit } from "@/server/habits";

const Patch = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  notes: z.string().max(2000).optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  up: z.boolean().optional(),
  down: z.boolean().optional(),
  repeatDays: z.number().int().min(1).max(127).optional(),
  checklist: z.array(z.object({ id: z.string().min(1).max(40), text: z.string().max(300), done: z.boolean() })).max(100).optional(),
  issueId: z.number().int().nullable().optional(),
  customReward: z.string().max(200).optional(),
  sortOrder: z.number().optional(),
});

export const PATCH = (req: Request, ctx: Ctx) =>
  mutate(async () => updateHabit(await idParam(ctx), await body(req, Patch)));

export const DELETE = (_req: Request, ctx: Ctx) =>
  mutate(async () => {
    await deleteHabit(await idParam(ctx));
    return { ok: true };
  });
