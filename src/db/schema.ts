import { sql } from "drizzle-orm";
import { blob, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/** All timestamps are unix epoch milliseconds. Day keys are "YYYY-MM-DD" in APP timezone. */
const now = sql`(unixepoch('subsec') * 1000)`;

// ─── Workspace ──────────────────────────────────────────────────────────────

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  color: text("color").notNull().default("#5e6ad2"),
  icon: text("icon").notNull().default("◆"),
  sortOrder: real("sort_order").notNull().default(0),
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at").notNull().default(now),
  updatedAt: integer("updated_at").notNull().default(now),
});

export const issues = sqliteTable(
  "issues",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Human number → identifier `${prefix}-${number}` e.g. STU-101 */
    number: integer("number").notNull().unique(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    /** backlog | todo | in_progress | done | canceled */
    status: text("status").notNull().default("todo"),
    /** 0 none · 1 urgent · 2 high · 3 medium · 4 low (Linear ordering) */
    priority: integer("priority").notNull().default(0),
    sortOrder: real("sort_order").notNull().default(0),
    /** XP/gold granted on completion — reversed if the issue is reopened. */
    rewardXp: integer("reward_xp").notNull().default(0),
    rewardGold: real("reward_gold").notNull().default(0),
    /** A real-life treat you pick for finishing this. When set, completing it earns no gold. */
    customReward: text("custom_reward").notNull().default(""),
    completedAt: integer("completed_at"),
    createdAt: integer("created_at").notNull().default(now),
    updatedAt: integer("updated_at").notNull().default(now),
  },
  (t) => [index("issues_project_idx").on(t.projectId), index("issues_status_idx").on(t.status)],
);

export const labels = sqliteTable("labels", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  color: text("color").notNull().default("#8a8f98"),
});

export const issueLabels = sqliteTable(
  "issue_labels",
  {
    issueId: integer("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    labelId: integer("label_id")
      .notNull()
      .references(() => labels.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.issueId, t.labelId] })],
);

// ─── Time tracking ─────────────────────────────────────────────────────────

export const timeEntries = sqliteTable(
  "time_entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    issueId: integer("issue_id").references(() => issues.id, { onDelete: "set null" }),
    projectId: integer("project_id").references(() => projects.id, { onDelete: "set null" }),
    /** stopwatch | pomodoro */
    mode: text("mode").notNull().default("stopwatch"),
    startedAt: integer("started_at").notNull(),
    endedAt: integer("ended_at").notNull(),
    durationSec: integer("duration_sec").notNull(),
    day: text("day").notNull(),
    note: text("note").notNull().default(""),
  },
  (t) => [
    index("time_issue_idx").on(t.issueId),
    index("time_project_idx").on(t.projectId),
    index("time_day_idx").on(t.day),
  ],
);

/** Singleton row (id = 1) — the one running/paused timer, persisted so reloads keep it. */
export const activeTimer = sqliteTable("active_timer", {
  id: integer("id").primaryKey(),
  issueId: integer("issue_id").references(() => issues.id, { onDelete: "cascade" }),
  projectId: integer("project_id").references(() => projects.id, { onDelete: "cascade" }),
  mode: text("mode").notNull().default("stopwatch"),
  /** focus | break (pomodoro only) */
  phase: text("phase").notNull().default("focus"),
  focusMin: integer("focus_min").notNull().default(25),
  breakMin: integer("break_min").notNull().default(5),
  /** When the current running segment started (null while paused). */
  segmentStartedAt: integer("segment_started_at"),
  /** Seconds accumulated in previous segments of this session. */
  accumulatedSec: integer("accumulated_sec").notNull().default(0),
  /** When the session (first segment) began. */
  sessionStartedAt: integer("session_started_at").notNull(),
  pomodorosCompleted: integer("pomodoros_completed").notNull().default(0),
});

// ─── Activity ──────────────────────────────────────────────────────────────

export const activities = sqliteTable(
  "activities",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** issue_created | status | priority | labels | title | project | time | comment |
     *  project_created | habit | daily | todo | reward | level_up | streak | fainted */
    type: text("type").notNull(),
    issueId: integer("issue_id").references(() => issues.id, { onDelete: "cascade" }),
    projectId: integer("project_id").references(() => projects.id, { onDelete: "cascade" }),
    habitId: integer("habit_id").references(() => habits.id, { onDelete: "set null" }),
    body: text("body").notNull().default(""),
    payload: text("payload", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    day: text("day").notNull(),
    createdAt: integer("created_at").notNull().default(now),
  },
  (t) => [
    index("activity_issue_idx").on(t.issueId),
    index("activity_project_idx").on(t.projectId),
    index("activity_day_idx").on(t.day),
  ],
);

// ─── Gamification ──────────────────────────────────────────────────────────

export type ChecklistItem = { id: string; text: string; done: boolean };

export const habits = sqliteTable("habits", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** habit (+/-) | daily (recurring checkbox) | todo (one-off checkbox) */
  type: text("type").notNull(),
  title: text("title").notNull(),
  notes: text("notes").notNull().default(""),
  /** trivial | easy | medium | hard */
  difficulty: text("difficulty").notNull().default("easy"),
  up: integer("up", { mode: "boolean" }).notNull().default(true),
  down: integer("down", { mode: "boolean" }).notNull().default(false),
  /** Bitmask of weekdays a daily is due: bit 0 = Sunday … bit 6 = Saturday. */
  repeatDays: integer("repeat_days").notNull().default(127),
  streak: integer("streak").notNull().default(0),
  bestStreak: integer("best_streak").notNull().default(0),
  /** Last day a + / check happened (habit streak bookkeeping). */
  lastUpDay: text("last_up_day"),
  /** todo: completed flag */
  completed: integer("completed", { mode: "boolean" }).notNull().default(false),
  /** Subtasks: [{ id, text, done }]. For dailies `done` only counts on `checklistDay`. */
  checklist: text("checklist", { mode: "json" }).$type<ChecklistItem[]>().notNull().default([]),
  checklistDay: text("checklist_day"),
  /** todo ↔ issue link: completing one completes the other. */
  issueId: integer("issue_id").references(() => issues.id, { onDelete: "set null" }),
  /** A real-life treat you pick for finishing this. When set, completing it earns no gold. */
  customReward: text("custom_reward").notNull().default(""),
  completedAt: integer("completed_at"),
  sortOrder: real("sort_order").notNull().default(0),
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at").notNull().default(now),
});

export const habitLogs = sqliteTable(
  "habit_logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    habitId: integer("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    /** +1 / -1 */
    delta: integer("delta").notNull(),
    xp: integer("xp").notNull().default(0),
    gold: integer("gold").notNull().default(0),
    createdAt: integer("created_at").notNull().default(now),
  },
  (t) => [index("habit_logs_habit_day_idx").on(t.habitId, t.day), index("habit_logs_day_idx").on(t.day)],
);

export const rewards = sqliteTable("rewards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  notes: text("notes").notNull().default(""),
  icon: text("icon").notNull().default("🎁"),
  cost: integer("cost").notNull(),
  /** custom | potion */
  kind: text("kind").notNull().default("custom"),
  timesRedeemed: integer("times_redeemed").notNull().default(0),
  sortOrder: real("sort_order").notNull().default(0),
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at").notNull().default(now),
});

/** Singleton row (id = 1). Level is derived from totalXp. */
export const player = sqliteTable("player", {
  id: integer("id").primaryKey(),
  /** Display name, set during onboarding. Empty = onboarding not done yet. */
  name: text("name").notNull().default(""),
  totalXp: integer("total_xp").notNull().default(0),
  /** Highest level ever reached — level-up fanfare only plays for new highs. */
  maxLevel: integer("max_level").notNull().default(1),
  gold: real("gold").notNull().default(0),
  hp: integer("hp").notNull().default(50),
  maxHp: integer("max_hp").notNull().default(50),
  /** Consecutive qualified days, counted up to (not including) today. */
  streak: integer("streak").notNull().default(0),
  bestStreak: integer("best_streak").notNull().default(0),
  /** Set to today once today's goal is met (so the streak ticks once). */
  qualifiedDay: text("qualified_day"),
  lastCronDay: text("last_cron_day"),
  createdAt: integer("created_at").notNull().default(now),
});

/** Singleton row (id = 1). */
export const settings = sqliteTable(
  "settings",
  {
    id: integer("id").primaryKey(),
    issuePrefix: text("issue_prefix").notNull().default("STU"),
    issueCounter: integer("issue_counter").notNull().default(100),
    /** Focus minutes needed for a day to count towards the streak. */
    dailyGoalMin: integer("daily_goal_min").notNull().default(60),
    hpPenalty: integer("hp_penalty", { mode: "boolean" }).notNull().default(true),
    pomodoroFocusMin: integer("pomodoro_focus_min").notNull().default(25),
    pomodoroBreakMin: integer("pomodoro_break_min").notNull().default(5),
    /** How many automatic change-log entries to keep per issue / project. Notes are never pruned. */
    changeLogLimit: integer("change_log_limit").notNull().default(50),
  },
  (t) => [uniqueIndex("settings_singleton").on(t.id)],
);

/** Real-life rewards unlocked by finishing tasks that carry a custom reward. */
export const treats = sqliteTable(
  "treats",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    /** What earned it, e.g. "STU-104 · Finish chapter 3". */
    source: text("source").notNull().default(""),
    habitId: integer("habit_id").references(() => habits.id, { onDelete: "set null" }),
    issueId: integer("issue_id").references(() => issues.id, { onDelete: "set null" }),
    earnedAt: integer("earned_at").notNull().default(now),
    claimedAt: integer("claimed_at"),
  },
  (t) => [index("treats_claimed_idx").on(t.claimedAt)],
);

/** Small user-supplied files (custom rank-up sounds), kept in the DB so backups include them. */
export const media = sqliteTable("media", {
  slot: text("slot").primaryKey(),
  mime: text("mime").notNull(),
  name: text("name").notNull().default(""),
  data: blob("data", { mode: "buffer" }).notNull(),
  updatedAt: integer("updated_at").notNull().default(now),
});

export type Project = typeof projects.$inferSelect;
export type Issue = typeof issues.$inferSelect;
export type Label = typeof labels.$inferSelect;
export type TimeEntry = typeof timeEntries.$inferSelect;
export type ActiveTimer = typeof activeTimer.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type Habit = typeof habits.$inferSelect;
export type HabitLog = typeof habitLogs.$inferSelect;
export type Reward = typeof rewards.$inferSelect;
export type Player = typeof player.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type Treat = typeof treats.$inferSelect;
