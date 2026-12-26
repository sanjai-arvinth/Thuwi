import { z } from "zod";
import { body, mutate, read } from "@/server/http";
import { addReview, listReviews } from "@/server/reviews";

export const GET = () => read(listReviews);

const Add = z.object({
  issueId: z.number().int(),
  firstDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const POST = (req: Request) =>
  mutate(async () => {
    const { issueId, firstDay } = await body(req, Add);
    await addReview(issueId, { firstDay });
    return { ok: true };
  });
