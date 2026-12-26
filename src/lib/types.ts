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
    /** Spaced-repetition cards due today (or overdue). */
    reviewsDue: number;
  };
}

export interface SettingsDTO {
  issuePrefix: string;
  dailyGoalMin: number;
  hpPenalty: boolean;
  pomodoroFocusMin: number;
  pomodoroBreakMin: number;
  changeLogLimit: number;
  autoReview: boolean;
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
  moduleId: number | null;
  parentId: number | null;
  dueDay: string | null;
  /** Sub-issue progress (only when it has sub-issues). */
  sub: { total: number; done: number } | null;
  /** Its spaced-repetition card, if it's on the schedule. */
  review: { dueDay: string; intervalDays: number; suspended: boolean } | null;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ModuleDTO {
  id: number;
  projectId: number;
  name: string;
  description: string;
  startDay: string | null;
  targetDay: string | null;
  sortOrder: number;
  createdAt: number;
  counts: Record<Status, number>;
  /** Issues that count towards progress (everything except canceled). */
  total: number;
  done: number;
  /** 0–100, rounded. */
  pct: number;
  timeSec: number;
}

export interface ReviewCardDTO {
  issueId: number;
  identifier: string;
  title: string;
  status: Status;
  projectId: number;
  moduleId: number | null;
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  dueDay: string;
  lastReviewedAt: number | null;
  suspended: boolean;
  createdAt: number;
}

export interface ReviewsDTO {
  today: string;
  cards: ReviewCardDTO[];
  stats: {
    due: number;
    reviewedToday: number;
    /** Share of reviews in the last 30 days answered Hard/Good/Easy (null = none yet). */
    retention: number | null;
    total: number;
    /** Cards due on each of the next 14 days (index 0 = today, including overdue). */
    forecast: { day: string; n: number }[];
  };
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
  /** First issue of the session (or null). */
  issueId: number | null;
  /** All issues this session counts for; logged time is split evenly. */
  issueIds: number[];
  projectId: number | null;
  mode: "stopwatch" | "pomodoro";
  phase: "focus" | "break";
  focusMin: number;
  breakMin: number;
  segmentStartedAt: number | null;
  accumulatedSec: number;
  sessionStartedAt: number;
  pomodorosCompleted: number;
  /** Seconds of this focus phase already logged (issue set changed mid-session). */
  loggedSec: number;
  note: string;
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
