import { z } from "zod";
import { body, idParam, mutate, type Ctx } from "@/server/http";
import { claimTreat, deleteTreat } from "@/server/habits";

const Patch = z.object({ claimed: z.boolean() });

export const PATCH = (req: Request, ctx: Ctx) =>
  mutate(async () => {
    await claimTreat(await idParam(ctx), (await body(req, Patch)).claimed);
    return { ok: true };
  });

export const DELETE = (_req: Request, ctx: Ctx) =>
  mutate(async () => {
    await deleteTreat(await idParam(ctx));
    return { ok: true };
  });
