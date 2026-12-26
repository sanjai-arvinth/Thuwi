import { NextResponse } from "next/server";
import { z } from "zod";
import { STATUSES } from "@/lib/constants";
import { body, guarded, idParam, mutate, type Ctx } from "@/server/http";
import { deleteIssue, getIssue, updateIssue } from "@/server/issues";

/** GET accepts a numeric id or an identifier (STU-101). */
export const GET = (_req: Request, ctx: Ctx) =>
  guarded(async () => {
    const { id } = await ctx.params;
    const issue = await getIssue(decodeURIComponent(id));
    if (!issue) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(issue);
  });

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const Patch = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().max(100000).optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
  projectId: z.number().int().optional(),
  sortOrder: z.number().optional(),
  labelIds: z.array(z.number().int()).optional(),
  customReward: z.string().max(200).optional(),
  moduleId: z.number().int().nullable().optional(),
  parentId: z.number().int().nullable().optional(),
  dueDay: Day.nullable().optional(),
});

export const PATCH = (req: Request, ctx: Ctx) =>
  mutate(async () => {
    const { issue, events } = await updateIssue(await idParam(ctx), await body(req, Patch));
    return { data: issue, events };
  }, true);

export const DELETE = (_req: Request, ctx: Ctx) =>
  mutate(async () => {
    await deleteIssue(await idParam(ctx));
    return { ok: true };
  });
