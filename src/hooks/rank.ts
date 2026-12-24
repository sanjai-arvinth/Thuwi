"use client";

import { rankProgress } from "@/lib/ranks";
import { useNow, usePlayer, useTimer } from "./data";
import { timerElapsed } from "./timer";

/** Today's focus seconds, live: what's logged plus the focus session that's running right now. */
export function useLiveFocusSec() {
  const { data: p } = usePlayer();
  const { data: t } = useTimer();
  const timer = t?.timer;
  const focusing = !!timer && timer.phase === "focus";
  useNow(1000, focusing && !!timer?.segmentStartedAt);
  if (!p) return null;
  return p.today.focusSec + (focusing ? timerElapsed(timer, t?.skew ?? 0) : 0);
}

export function useTodayRank() {
  const sec = useLiveFocusSec();
  return sec == null ? null : { sec, ...rankProgress(sec) };
}
