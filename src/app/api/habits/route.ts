import { z } from "zod";
import { DIFFICULTIES } from "@/lib/constants";
import { body, mutate, read } from "@/server/http";
import { createHabit, listHabits } from "@/server/habits";

export const GET = () => read(listHabits);

const Create = z.object({
  type: z.enum(["habit", "daily", "todo"]),
  title: z.string().trim().min(1).max(200),
  notes: z.string().max(2000).optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  up: z.boolean().optional(),
  down: z.boolean().optional(),
  repeatDays: z.number().int().min(1).max(127).optional(),
  checklist: z.array(z.object({ id: z.string().min(1).max(40), text: z.string().max(300), done: z.boolean() })).max(100).optional(),
  issueId: z.number().int().nullable().optional(),
  customReward: z.string().max(200).optional(),
});

export const POST = (req: Request) => mutate(async () => createHabit(await body(req, Create)));
