import { NextResponse } from "next/server";
import { z } from "zod";
import { onboard } from "@/server/admin";
import { playerDTO, runCron } from "@/server/game";
import { body, guarded, mutate } from "@/server/http";

/** Fetching the player also runs the daily cron (streak + missed dailies). */
export const GET = () =>
  guarded(async () => {
    const events = await runCron();
    return NextResponse.json({ player: await playerDTO(), events });
  });

const Patch = z.object({
  name: z.string().trim().min(1).max(40),
  dailyGoalMin: z.number().int().min(5).max(720).optional(),
});

/** Onboarding / rename. */
export const PATCH = (req: Request) =>
  mutate(async () => {
    await onboard(await body(req, Patch));
    return { ok: true };
  });
