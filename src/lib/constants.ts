export const STATUSES = ["backlog", "todo", "in_progress", "done", "canceled"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_META: Record<Status, { label: string; color: string }> = {
  backlog: { label: "Backlog", color: "#6b6f78" },
  todo: { label: "Todo", color: "#b4b8c0" },
  in_progress: { label: "In Progress", color: "#f2c94c" },
  done: { label: "Done", color: "#5e6ad2" },
  canceled: { label: "Canceled", color: "#5c606b" },
};

/** Board columns (canceled is hidden from the board, still visible in list). */
export const BOARD_STATUSES: Status[] = ["backlog", "todo", "in_progress", "done"];

export const PRIORITIES = [1, 2, 3, 4, 0] as const;
export type Priority = 0 | 1 | 2 | 3 | 4;

export const PRIORITY_META: Record<Priority, { label: string; short: string }> = {
  0: { label: "No priority", short: "—" },
  1: { label: "Urgent", short: "Urgent" },
  2: { label: "High", short: "High" },
  3: { label: "Medium", short: "Medium" },
  4: { label: "Low", short: "Low" },
};

export const DIFFICULTIES = ["trivial", "easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const DIFFICULTY_META: Record<Difficulty, { label: string; mult: number; damage: number; pips: number }> = {
  trivial: { label: "Trivial", mult: 0.5, damage: 1, pips: 1 },
  easy: { label: "Easy", mult: 1, damage: 2, pips: 2 },
  medium: { label: "Medium", mult: 1.5, damage: 3, pips: 3 },
  hard: { label: "Hard", mult: 2, damage: 5, pips: 4 },
};

export const PROJECT_COLORS = ["#5e6ad2", "#4cb782", "#f2994a", "#eb5757", "#bb87fc", "#26b5ce", "#f2c94c", "#e86ea8"];

export const STREAK_MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];

export const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
