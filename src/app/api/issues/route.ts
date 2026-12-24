import { z } from "zod";
import { STATUSES } from "@/lib/constants";
import { body, mutate, read } from "@/server/http";
import { createIssue, listIssues } from "@/server/issues";

export function GET(req: Request) {
  const pid = new URL(req.url).searchParams.get("projectId");
  return read(() => listIssues(pid ? Number(pid) : undefined));
}

const Create = z.object({
  projectId: z.number().int(),
  title: z.string().trim().min(1).max(300),
  description: z.string().max(100000).optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
  labelIds: z.array(z.number().int()).optional(),
  customReward: z.string().max(200).optional(),
});

export const POST = (req: Request) => mutate(async () => createIssue(await body(req, Create)));
