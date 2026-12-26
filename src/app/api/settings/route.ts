import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { checkStreak, getSettings, pruneAllChanges } from "@/server/game";
import { body, mutate, read } from "@/server/http";

export const GET = () => read(getSettings);

const Patch = z.object({
  issuePrefix: z.string().trim().min(1).max(6).regex(/^[A-Za-z]+$/).transform((s) => s.toUpperCase()).optional(),
  dailyGoalMin: z.number().int().min(5).max(720).optional(),
  hpPenalty: z.boolean().optional(),
  pomodoroFocusMin: z.number().int().min(1).max(180).optional(),
  pomodoroBreakMin: z.number().int().min(1).max(60).optional(),
  changeLogLimit: z.number().int().min(5).max(1000).optional(),
  autoReview: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  return mutate(async () => {
    const patch = await body(req, Patch);
    await db.update(schema.settings).set(patch).where(eq(schema.settings.id, 1));
    if (patch.changeLogLimit !== undefined) await pruneAllChanges();
    const events = await checkStreak();
    return { data: await getSettings(), events };
  }, true);
}
