"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useReducer, useRef } from "react";
import { api } from "@/lib/api";
import { playEvents, toastError } from "@/lib/fx";
import type {
  ActivityDTO,
  GameEvent,
  HabitDTO,
  IssueDTO,
  LabelDTO,
  MutationResult,
  PlayerDTO,
  ProjectDTO,
  RewardDTO,
  SettingsDTO,
  StatsDTO,
  TimerDTO,
  TreatDTO,
  BackupStatusDTO,
} from "@/lib/types";
import type { Priority, Status } from "@/lib/constants";

export type IssuePatchInput = Partial<{
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  projectId: number;
  sortOrder: number;
  labelIds: number[];
  customReward: string;
}>;

export const qk = {
  player: ["player"] as const,
  settings: ["settings"] as const,
  projects: ["projects"] as const,
  labels: ["labels"] as const,
  issues: (projectId?: number) => ["issues", projectId ?? "all"] as const,
  issue: (ref: string | number) => ["issue", String(ref)] as const,
  activity: (scope: string) => ["activity", scope] as const,
  timer: ["timer"] as const,
  habits: ["habits"] as const,
  rewards: ["rewards"] as const,
  stats: ["stats"] as const,
  treats: ["treats"] as const,
  backups: ["backups"] as const,
};

/** Apply the standard mutation envelope: refresh the player and play the juice. */
export function applyResult<T>(qc: QueryClient, res: MutationResult<T>, origin?: { x: number; y: number }) {
  qc.setQueryData(qk.player, res.player);
  playEvents(res.events, { origin });
}

// ─── Queries ───────────────────────────────────────────────────────────────

export function usePlayer() {
  const ran = useRef(false);
  const q = useQuery({
    queryKey: qk.player,
    queryFn: async () => {
      const r = await api.get<{ player: PlayerDTO; events: GameEvent[] }>("/api/player");
      if (!ran.current) {
        ran.current = true;
        // Cron results (missed dailies, etc.) — let the UI settle first.
        if (r.events.length) setTimeout(() => playEvents(r.events), 900);
      }
      return r.player;
    },
    refetchInterval: 60_000,
  });
  return q;
}

export const useSettings = () => useQuery({ queryKey: qk.settings, queryFn: () => api.get<SettingsDTO>("/api/settings") });
export const useProjects = () => useQuery({ queryKey: qk.projects, queryFn: () => api.get<ProjectDTO[]>("/api/projects") });
export const useLabels = () => useQuery({ queryKey: qk.labels, queryFn: () => api.get<LabelDTO[]>("/api/labels") });

export function useIssues(projectId?: number) {
  return useQuery({
    queryKey: qk.issues(projectId),
    queryFn: () => api.get<IssueDTO[]>(projectId ? `/api/issues?projectId=${projectId}` : "/api/issues"),
  });
}

export function useIssue(ref: string | number | undefined) {
  return useQuery({
    queryKey: qk.issue(ref ?? ""),
    queryFn: () => api.get<IssueDTO>(`/api/issues/${encodeURIComponent(String(ref))}`),
    enabled: !!ref,
  });
}

export function useActivity(scope: { issueId?: number; projectId?: number; limit?: number; kind?: "notes" | "changes" }) {
  const key = `${scope.issueId ? `issue:${scope.issueId}` : scope.projectId ? `project:${scope.projectId}` : "all"}:${scope.kind ?? "all"}`;
  const qs = new URLSearchParams();
  if (scope.kind) qs.set("kind", scope.kind);
  if (scope.issueId) qs.set("issueId", String(scope.issueId));
  if (scope.projectId) qs.set("projectId", String(scope.projectId));
  if (scope.limit) qs.set("limit", String(scope.limit));
  return useQuery({
    queryKey: qk.activity(key),
    queryFn: () => api.get<ActivityDTO[]>(`/api/activity?${qs}`),
    refetchInterval: 30_000,
  });
}

export const useHabits = () => useQuery({ queryKey: qk.habits, queryFn: () => api.get<HabitDTO[]>("/api/habits") });
export const useRewards = () => useQuery({ queryKey: qk.rewards, queryFn: () => api.get<RewardDTO[]>("/api/rewards") });
export const useStats = () => useQuery({ queryKey: qk.stats, queryFn: () => api.get<StatsDTO>("/api/stats") });
export const useTreats = () => useQuery({ queryKey: qk.treats, queryFn: () => api.get<TreatDTO[]>("/api/treats") });
export const useBackups = () => useQuery({ queryKey: qk.backups, queryFn: () => api.get<BackupStatusDTO>("/api/backups") });

/** Timer + clock skew so elapsed time is correct even if the laptop clock drifts from the server's. */
export interface TimerState {
  timer: TimerDTO | null;
  skew: number;
}
export function useTimer() {
  return useQuery({
    queryKey: qk.timer,
    queryFn: async (): Promise<TimerState> => {
      const r = await api.get<{ timer: TimerDTO | null; serverNow: number }>("/api/timer");
      return { timer: r.timer, skew: r.serverNow - Date.now() };
    },
    refetchInterval: 30_000,
  });
}

// ─── Invalidation helpers ──────────────────────────────────────────────────

function refreshAfterIssueChange(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: qk.habits });
  void qc.invalidateQueries({ queryKey: qk.treats });
  void qc.invalidateQueries({ queryKey: ["activity"] });
  void qc.invalidateQueries({ queryKey: qk.projects });
  void qc.invalidateQueries({ queryKey: qk.stats });
}

function patchIssueCaches(qc: QueryClient, id: number, fn: (i: IssueDTO) => IssueDTO) {
  qc.setQueriesData<IssueDTO[]>({ queryKey: ["issues"] }, (old) => old?.map((i) => (i.id === id ? fn(i) : i)));
  qc.setQueriesData<IssueDTO>({ queryKey: ["issue"] }, (old) => (old && old.id === id ? fn(old) : old));
}

// ─── Issue mutations ───────────────────────────────────────────────────────

export function useUpdateIssue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: IssuePatchInput; origin?: { x: number; y: number } }) =>
      api.patch<IssueDTO>(`/api/issues/${id}`, patch),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: ["issues"] });
      await qc.cancelQueries({ queryKey: ["issue"] });
      const snapshot: [readonly unknown[], unknown][] = [
        ...qc.getQueriesData({ queryKey: ["issues"] }),
        ...qc.getQueriesData({ queryKey: ["issue"] }),
      ];
      // Optimistic: the UI moves instantly, the server catches up.
      patchIssueCaches(qc, id, (i) => ({ ...i, ...patch, updatedAt: Date.now() }));
      // Completing an issue stops its timer (the server logs the session).
      if (patch.status === "done") {
        const t = qc.getQueryData<TimerState>(qk.timer);
        if (t?.timer?.issueId === id) {
          snapshot.push([qk.timer, t]);
          qc.setQueryData<TimerState>(qk.timer, { ...t, timer: null });
        }
      }
      return { snapshot };
    },
    onError: (e, _v, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
      toastError(e.message);
    },
    onSuccess: (res, vars) => {
      patchIssueCaches(qc, res.data.id, () => res.data);
      applyResult(qc, res, vars.origin);
      refreshAfterIssueChange(qc);
      if (vars.patch.status === "done") {
        void qc.invalidateQueries({ queryKey: qk.timer });
        void qc.invalidateQueries({ queryKey: ["issues"] });
      }
    },
  });
}

export function useCreateIssue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      projectId: number;
      title: string;
      description?: string;
      status?: string;
      priority?: number;
      labelIds?: number[];
    }) => api.post<IssueDTO>("/api/issues", input),
    onSuccess: (res) => {
      const issue = res.data;
      for (const key of [qk.issues(issue.projectId), qk.issues()]) {
        qc.setQueryData<IssueDTO[]>(key, (old) => (old ? [issue, ...old] : old));
      }
      applyResult(qc, res);
      refreshAfterIssueChange(qc);
    },
    onError: (e) => toastError(e.message),
  });
}

export function useDeleteIssue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.del(`/api/issues/${id}`),
    onMutate: (id) => {
      qc.setQueriesData<IssueDTO[]>({ queryKey: ["issues"] }, (old) => old?.filter((i) => i.id !== id));
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["issues"] });
      void qc.invalidateQueries({ queryKey: qk.timer });
      refreshAfterIssueChange(qc);
    },
    onError: (e) => toastError(e.message),
  });
}

// ─── Projects / labels / settings ──────────────────────────────────────────

export function useProjectMutations() {
  const qc = useQueryClient();
  const done = () => {
    void qc.invalidateQueries({ queryKey: qk.projects });
    void qc.invalidateQueries({ queryKey: ["activity"] });
  };
  const create = useMutation({
    mutationFn: (input: { name: string; description?: string; color?: string; icon?: string }) =>
      api.post<ProjectDTO>("/api/projects", input),
    onSuccess: done,
    onError: (e) => toastError(e.message),
  });
  const update = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Partial<Pick<ProjectDTO, "name" | "description" | "color" | "icon" | "archived">> }) =>
      api.patch<ProjectDTO>(`/api/projects/${id}`, patch),
    onMutate: ({ id, patch }) => {
      qc.setQueryData<ProjectDTO[]>(qk.projects, (old) => old?.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    },
    onSuccess: done,
    onError: (e) => toastError(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/api/projects/${id}`),
    onSuccess: () => {
      done();
      void qc.invalidateQueries({ queryKey: ["issues"] });
      void qc.invalidateQueries({ queryKey: qk.stats });
    },
    onError: (e) => toastError(e.message),
  });
  return { create, update, remove };
}

export function useLabelMutations() {
  const qc = useQueryClient();
  const create = useMutation({
    mutationFn: (input: { name: string; color: string }) => api.post<LabelDTO>("/api/labels", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.labels }),
    onError: (e) => toastError(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/api/labels/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.labels });
      void qc.invalidateQueries({ queryKey: ["issues"] });
    },
    onError: (e) => toastError(e.message),
  });
  return { create, remove };
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<SettingsDTO>) => api.patch<SettingsDTO>("/api/settings", patch),
    onMutate: (patch) => qc.setQueryData<SettingsDTO>(qk.settings, (old) => (old ? { ...old, ...patch } : old)),
    onSuccess: (res) => {
      qc.setQueryData(qk.settings, res.data);
      applyResult(qc, res);
      void qc.invalidateQueries({ queryKey: ["issues"] });
      void qc.invalidateQueries({ queryKey: ["issue"] });
    },
    onError: (e) => toastError(e.message),
  });
}

// ─── Activity ──────────────────────────────────────────────────────────────

export function useAddComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { issueId?: number; projectId?: number; body: string }) => api.post<ActivityDTO>("/api/activity", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["activity"] }),
    onError: (e) => toastError(e.message),
  });
}

export function useDeleteComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.del(`/api/activity/${id}`),
    onMutate: (id) => {
      qc.setQueriesData<ActivityDTO[]>({ queryKey: ["activity"] }, (old) => old?.filter((a) => a.id !== id));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["activity"] }),
  });
}

// ─── Timer ─────────────────────────────────────────────────────────────────

export type TimerActionInput =
  | { action: "start"; issueId?: number | null; projectId?: number | null; mode?: "stopwatch" | "pomodoro"; focusMin?: number; breakMin?: number }
  | { action: "pause" | "resume" | "stop" | "discard" | "complete_phase" };

export function useTimerAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: TimerActionInput) =>
      api.post<{ timer: TimerDTO | null; serverNow: number }>("/api/timer", a),
    onMutate: async (a) => {
      await qc.cancelQueries({ queryKey: qk.timer });
      const prev = qc.getQueryData<TimerState>(qk.timer);
      const skew = prev?.skew ?? 0;
      const now = Date.now() + skew;
      const t = prev?.timer ?? null;
      let next: TimerDTO | null = t;
      if (a.action === "start") {
        next = {
          issueId: a.issueId ?? null,
          projectId: a.projectId ?? null,
          mode: a.mode ?? "stopwatch",
          phase: "focus",
          focusMin: a.focusMin ?? 25,
          breakMin: a.breakMin ?? 5,
          segmentStartedAt: now,
          accumulatedSec: 0,
          sessionStartedAt: now,
          pomodorosCompleted: 0,
        };
      } else if (t && a.action === "pause" && t.segmentStartedAt) {
        next = { ...t, accumulatedSec: t.accumulatedSec + Math.floor((now - t.segmentStartedAt) / 1000), segmentStartedAt: null };
      } else if (t && a.action === "resume" && !t.segmentStartedAt) {
        next = { ...t, segmentStartedAt: now };
      } else if (a.action === "stop" || a.action === "discard") {
        next = null;
      }
      qc.setQueryData<TimerState>(qk.timer, { timer: next, skew });
      return { prev };
    },
    onError: (e, _a, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.timer, ctx.prev);
      toastError(e.message);
    },
    onSuccess: (res, a) => {
      qc.setQueryData<TimerState>(qk.timer, { timer: res.data.timer, skew: res.data.serverNow - Date.now() });
      applyResult(qc, res);
      if (a.action === "stop" || a.action === "start" || a.action === "complete_phase") {
        void qc.invalidateQueries({ queryKey: ["issues"] });
        void qc.invalidateQueries({ queryKey: ["issue"] });
        refreshAfterIssueChange(qc);
      }
    },
  });
}

export function useManualTime() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { issueId?: number | null; projectId?: number | null; minutes: number }) => api.post("/api/time", input),
    onSuccess: (res) => {
      applyResult(qc, res);
      void qc.invalidateQueries({ queryKey: ["issues"] });
      void qc.invalidateQueries({ queryKey: ["issue"] });
      refreshAfterIssueChange(qc);
    },
    onError: (e) => toastError(e.message),
  });
}

// ─── Habits & rewards ──────────────────────────────────────────────────────

export function useScoreHabit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, direction }: { id: number; direction: "up" | "down"; origin?: { x: number; y: number } }) =>
      api.post(`/api/habits/${id}/score`, { direction }),
    onMutate: async ({ id, direction }) => {
      await qc.cancelQueries({ queryKey: qk.habits });
      const prev = qc.getQueryData<HabitDTO[]>(qk.habits);
      qc.setQueryData<HabitDTO[]>(qk.habits, (old) =>
        old?.map((h) => {
          if (h.id !== id) return h;
          if (h.type === "habit")
            return direction === "up" ? { ...h, upToday: h.upToday + 1 } : { ...h, downToday: h.downToday + 1 };
          if (h.type === "daily")
            return direction === "up"
              ? { ...h, doneToday: true, streak: h.streak + 1 }
              : { ...h, doneToday: false, streak: Math.max(0, h.streak - 1) };
          return { ...h, completed: direction === "up", doneToday: direction === "up", completedAt: direction === "up" ? Date.now() : null };
        }),
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.habits, ctx.prev);
      toastError(e.message);
    },
    onSuccess: (res, vars) => {
      applyResult(qc, res, vars.origin);
      void qc.invalidateQueries({ queryKey: qk.habits });
      void qc.invalidateQueries({ queryKey: qk.stats });
      void qc.invalidateQueries({ queryKey: qk.treats });
      void qc.invalidateQueries({ queryKey: ["activity"] });
      void qc.invalidateQueries({ queryKey: ["issues"] });
      void qc.invalidateQueries({ queryKey: ["issue"] });
      void qc.invalidateQueries({ queryKey: qk.projects });
      void qc.invalidateQueries({ queryKey: qk.timer });
    },
  });
}

export function useHabitMutations() {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: qk.habits });
  const create = useMutation({
    mutationFn: (input: Partial<HabitDTO> & { type: HabitDTO["type"]; title: string }) => api.post<HabitDTO>("/api/habits", input),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: qk.habits });
      const temp: HabitDTO = {
        id: -Date.now(),
        type: input.type,
        title: input.title,
        notes: input.notes ?? "",
        difficulty: input.difficulty ?? "easy",
        up: input.up ?? true,
        down: input.down ?? false,
        repeatDays: input.repeatDays ?? 127,
        streak: 0,
        bestStreak: 0,
        completed: false,
        completedAt: null,
        sortOrder: -1e9,
        checklist: input.checklist ?? [],
        issueId: input.issueId ?? null,
        customReward: input.customReward ?? "",
        issue: null,
        dueToday: true,
        doneToday: false,
        upToday: 0,
        downToday: 0,
      };
      qc.setQueryData<HabitDTO[]>(qk.habits, (old) => (old ? [temp, ...old] : [temp]));
    },
    onSuccess: () => {
      void done();
      void qc.invalidateQueries({ queryKey: qk.player });
    },
    onError: (e) => {
      void done();
      toastError(e.message);
    },
  });
  const update = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Partial<Omit<HabitDTO, "issue">> }) => api.patch(`/api/habits/${id}`, patch),
    onMutate: ({ id, patch }) => {
      qc.setQueryData<HabitDTO[]>(qk.habits, (old) => old?.map((h) => (h.id === id ? { ...h, ...patch } : h)));
    },
    onSuccess: () => {
      void done();
      void qc.invalidateQueries({ queryKey: qk.player });
    },
    onError: (e) => toastError(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/api/habits/${id}`),
    onMutate: (id) => {
      qc.setQueryData<HabitDTO[]>(qk.habits, (old) => old?.filter((h) => h.id !== id));
    },
    onSuccess: () => {
      void done();
      void qc.invalidateQueries({ queryKey: qk.player });
    },
  });
  return { create, update, remove };
}

export function useRewardMutations() {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: qk.rewards });
  const create = useMutation({
    mutationFn: (input: { title: string; cost: number; icon?: string; notes?: string }) => api.post<RewardDTO>("/api/rewards", input),
    onSuccess: done,
    onError: (e) => toastError(e.message),
  });
  const update = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Partial<RewardDTO> }) => api.patch(`/api/rewards/${id}`, patch),
    onSuccess: done,
    onError: (e) => toastError(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/api/rewards/${id}`),
    onMutate: (id) => {
      qc.setQueryData<RewardDTO[]>(qk.rewards, (old) => old?.filter((r) => r.id !== id));
    },
    onSuccess: done,
  });
  const redeem = useMutation({
    mutationFn: (id: number) => api.post(`/api/rewards/${id}/redeem`),
    onMutate: async (id) => {
      // Optimistically deduct gold so the counter ticks down immediately.
      const r = qc.getQueryData<RewardDTO[]>(qk.rewards)?.find((x) => x.id === id);
      const prev = qc.getQueryData<PlayerDTO>(qk.player);
      if (r && prev) qc.setQueryData<PlayerDTO>(qk.player, { ...prev, gold: prev.gold - r.cost });
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.player, ctx.prev);
      toastError(e.message);
    },
    onSuccess: (res) => {
      applyResult(qc, res);
      void done();
      void qc.invalidateQueries({ queryKey: ["activity"] });
    },
  });
  return { create, update, remove, redeem };
}

// ─── Treats, onboarding, backups ──────────────────────────────────────────

export function useTreatMutations() {
  const qc = useQueryClient();
  const claim = useMutation({
    mutationFn: ({ id, claimed }: { id: number; claimed: boolean }) => api.patch(`/api/treats/${id}`, { claimed }),
    onMutate: ({ id, claimed }) => {
      qc.setQueryData<TreatDTO[]>(qk.treats, (old) => old?.map((t) => (t.id === id ? { ...t, claimedAt: claimed ? Date.now() : null } : t)));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.treats }),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/api/treats/${id}`),
    onMutate: (id) => qc.setQueryData<TreatDTO[]>(qk.treats, (old) => old?.filter((t) => t.id !== id)),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.treats }),
  });
  return { claim, remove };
}

export function useOnboard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; dailyGoalMin?: number }) => api.patch("/api/player", input),
    onSuccess: (res) => {
      applyResult(qc, res);
      void qc.invalidateQueries();
    },
    onError: (e) => toastError(e.message),
  });
}

/** Re-render every `ms` — used by ticking clocks. */
export function useNow(ms = 1000, enabled = true) {
  const [, tick] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(tick, ms);
    return () => clearInterval(id);
  }, [ms, enabled]);
  return Date.now();
}
