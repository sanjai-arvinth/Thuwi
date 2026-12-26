import { z } from "zod";
import { STATUSES } from "@/lib/constants";
import { body, mutate, read } from "@/server/http";
import { createIssue, listIssues } from "@/server/issues";

export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const n = (k: string) => (q.get(k) ? Number(q.get(k)) : undefined);
  return read(() => listIssues({ projectId: n("projectId"), moduleId: n("moduleId"), parentId: n("parentId") }));
}

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const Create = z.object({
  projectId: z.number().int(),
  title: z.string().trim().min(1).max(300),
  description: z.string().max(100000).optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
  labelIds: z.array(z.number().int()).optional(),
  customReward: z.string().max(200).optional(),
  moduleId: z.number().int().nullable().optional(),
  parentId: z.number().int().nullable().optional(),
  dueDay: Day.nullable().optional(),
});

export const POST = (req: Request) => mutate(async () => createIssue(await body(req, Create)));
