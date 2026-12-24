import { idParam, mutate, type Ctx } from "@/server/http";
import { redeemReward } from "@/server/habits";

export const POST = (_req: Request, ctx: Ctx) =>
  mutate(async () => ({ data: { ok: true }, events: await redeemReward(await idParam(ctx)) }), true);
