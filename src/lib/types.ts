import type { Difficulty, Priority, Status } from "./constants";

export type GameEvent =
  | { kind: "reward"; xp: number; gold: number; crit: 1 | 1.5 | 2; reason: string; big?: boolean }
  | { kind: "revoke"; xp: number; gold: number; reason: string }
  | { kind: "damage"; hp: number; reason: string }
  | { kind: "heal"; hp: number; reason: string }
  | { kind: "spend"; gold: number; reason: string }
  | { kind: "levelUp"; level: number }
  | { kind: "streak"; streak: number; milestone: boolean }
  | { kind: "fainted"; goldLost: number }
  | { kind: "treat"; title: string; source: string };

export interface PlayerDTO {
  /** The account's login name. */
  username: string;
  /** Display name; empty until onboarding is done. */
  name: string;
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  totalXp: number;
  gold: number;
  hp: number;
  maxHp: number;
  /** Streak including today if today already qualified. */
  streak: number;
  bestStreak: number;
  multiplier: number;
  today: {
    day: string;
    focusSec: number;
    goalSec: number;
    qualified: boolean;
    dailiesDue: number;
    dailiesDone: number;
  };
}

export interface SettingsDTO {
  issuePrefix: string;
  dailyGoalMin: number;
  hpPenalty: boolean;
  pomodoroFocusMin: number;
  pomodoroBreakMin: number;
  changeLogLimit: number;
  /** Uploaded rank-up sounds (file names), null = built-in synth. */
  sounds: { tier: string | null; league: string | null };
}

export interface ProjectDTO {
  id: number;
  slug: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  sortOrder: number;
  archived: boolean;
  createdAt: number;
  timeSec: number;
  weekSec: number;
  counts: Record<Status, number>;
}

export interface LabelDTO {
  id: number;
  name: string;
  color: string;
}

export interface IssueDTO {
  id: number;
  number: number;
  identifier: string;
  projectId: number;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  sortOrder: number;
  labelIds: number[];
  timeSec: number;
  customReward: string;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ActivityDTO {
  id: number;
  type: string;
  issueId: number | null;
  projectId: number | null;
  habitId: number | null;
  body: string;
  payload: Record<string, unknown>;
  createdAt: number;
  issue?: { identifier: string; title: string } | null;
}

export interface TimerDTO {
  issueId: number | null;
  projectId: number | null;
  mode: "stopwatch" | "pomodoro";
  phase: "focus" | "break";
  focusMin: number;
  breakMin: number;
  segmentStartedAt: number | null;
  accumulatedSec: number;
  sessionStartedAt: number;
  pomodorosCompleted: number;
}

export interface HabitDTO {
  id: number;
  type: "habit" | "daily" | "todo";
  title: string;
  notes: string;
  difficulty: Difficulty;
  up: boolean;
  down: boolean;
  repeatDays: number;
  streak: number;
  bestStreak: number;
  completed: boolean;
  completedAt: number | null;
  sortOrder: number;
  checklist: ChecklistItem[];
  issueId: number | null;
  customReward: string;
  // derived
  issue: { identifier: string; title: string; status: Status } | null;
  dueToday: boolean;
  doneToday: boolean;
  upToday: number;
  downToday: number;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TreatDTO {
  id: number;
  title: string;
  source: string;
  earnedAt: number;
  claimedAt: number | null;
}

export interface BackupDTO {
  file: string;
  createdAt: number;
  reason: string;
  sizeRaw: number;
  sizeGz: number;
  offsite?: "ok" | "failed" | null;
}

export interface BackupStatusDTO {
  dir: string;
  intervalHours: number;
  /** Cloud vault (S3-compatible bucket): backups + the copy other devices sign in to. */
  offsite: { configured: boolean; target: string | null; lastError: string | null; syncedAt: number | null; intervalMin: number };
  backups: BackupDTO[];
}

export interface RewardDTO {
  id: number;
  title: string;
  notes: string;
  icon: string;
  cost: number;
  kind: "custom" | "potion";
  timesRedeemed: number;
  sortOrder: number;
}

export interface StatsDTO {
  today: string;
  heatmap: { day: string; focusSec: number; completions: number }[];
  last7: { day: string; focusSec: number }[];
  todaySec: number;
  weekSec: number;
  totalSec: number;
  doneThisWeek: number;
  projectWeek: { projectId: number; sec: number }[];
}

/** Envelope returned by every mutation. */
export interface MutationResult<T> {
  data: T;
  events: GameEvent[];
  player: PlayerDTO;
}
