import { z } from "zod";
import { body, mutate, read } from "@/server/http";
import { createReward, listRewards } from "@/server/habits";

export const GET = () => read(listRewards);

const Create = z.object({
  title: z.string().trim().min(1).max(120),
  cost: z.number().int().min(1).max(100000),
  icon: z.string().max(8).optional(),
  notes: z.string().max(1000).optional(),
});

export const POST = (req: Request) => mutate(async () => createReward(await body(req, Create)));
