import { z } from "zod";
import { body, mutate, read } from "@/server/http";
import { createModule, listModules } from "@/server/issues";

export function GET(req: Request) {
  const pid = new URL(req.url).searchParams.get("projectId");
  return read(() => listModules(pid ? Number(pid) : undefined));
}

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const Create = z.object({
  projectId: z.number().int(),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(20000).optional(),
  startDay: Day.nullable().optional(),
  targetDay: Day.nullable().optional(),
});

export const POST = (req: Request) => mutate(async () => createModule(await body(req, Create)));
