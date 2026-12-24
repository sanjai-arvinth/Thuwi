import { z } from "zod";
import { body, mutate, read } from "@/server/http";
import { createLabel, listLabels } from "@/server/issues";

export const GET = () => read(listLabels);

const Create = z.object({ name: z.string().trim().min(1).max(40), color: z.string().max(20).default("#8a8f98") });

export const POST = (req: Request) =>
  mutate(async () => {
    const b = await body(req, Create);
    return createLabel(b.name, b.color);
  });
