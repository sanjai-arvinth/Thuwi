import { z } from "zod";
import { body, idParam, mutate, type Ctx } from "@/server/http";
import { rateReview } from "@/server/reviews";

const Rate = z.object({ rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]) });

export const POST = (req: Request, ctx: Ctx) =>
  mutate(async () => {
    const { rating } = await body(req, Rate);
    const { events, dueDay, intervalDays } = await rateReview(await idParam(ctx), rating);
    return { data: { dueDay, intervalDays }, events };
  }, true);
