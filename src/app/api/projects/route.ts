import { z } from "zod";
import { body, mutate, read } from "@/server/http";
import { createProject, listProjects } from "@/server/issues";

export const GET = () => read(listProjects);

const Create = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().max(20000).optional(),
  color: z.string().max(20).optional(),
  icon: z.string().max(4).optional(),
});

export const POST = (req: Request) => mutate(async () => createProject(await body(req, Create)));
