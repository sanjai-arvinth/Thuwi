import { sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { addDays, dayKey } from "@/lib/day";

const { projects, issues, labels, issueLabels, timeEntries, activities, habits, habitLogs, rewards, player, settings } = schema;

/** Deterministic PRNG so the demo heatmap looks the same every reset. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function isEmpty() {
  const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(projects);
  return Number(n) === 0;
}

export async function seed() {
  const rand = mulberry32(42);
  const now = Date.now();
  const today = dayKey(now);
  const H = 3600_000;
  const D = 24 * H;

  await db.insert(settings).values({ id: 1, issuePrefix: "STU", issueCounter: 100 }).onConflictDoNothing();

  // ── Projects
  const [dsa, sys, llm] = await db
    .insert(projects)
    .values([
      {
        slug: "dsa-prep",
        name: "DSA Prep",
        icon: "◆",
        color: "#5e6ad2",
        sortOrder: 1,
        description:
          "Grind the **Blind 75 + NeetCode 150** patterns.\n\n- Arrays & hashing → two pointers → sliding window\n- Trees, graphs, DP\n- Target: 2 problems / day, mock interview every Sunday",
        createdAt: now - 40 * D,
      },
      {
        slug: "system-design",
        name: "System Design",
        icon: "▲",
        color: "#4cb782",
        sortOrder: 2,
        description: "Work through *Designing Data-Intensive Applications* and classic interview designs.",
        createdAt: now - 35 * D,
      },
      {
        slug: "llm-research",
        name: "LLM Research",
        icon: "●",
        color: "#bb87fc",
        sortOrder: 3,
        description: "Read papers, reproduce small experiments, keep notes on what actually matters.",
        createdAt: now - 20 * D,
      },
    ])
    .returning();

  // ── Labels
  const ls = await db
    .insert(labels)
    .values([
      { name: "leetcode", color: "#f2994a" },
      { name: "reading", color: "#26b5ce" },
      { name: "paper", color: "#bb87fc" },
      { name: "revision", color: "#f2c94c" },
      { name: "notes", color: "#4cb782" },
      { name: "mock", color: "#eb5757" },
    ])
    .returning();
  const L = Object.fromEntries(ls.map((l) => [l.name, l.id]));

  // ── Issues
  type Seed = { p: number; t: string; s: string; pr: number; l?: string[]; d?: string; ago?: number };
  const items: Seed[] = [
    { p: dsa.id, t: "Sliding window: Longest substring without repeating characters", s: "done", pr: 2, l: ["leetcode"], ago: 12 },
    { p: dsa.id, t: "Two pointers: 3Sum & Container With Most Water", s: "done", pr: 3, l: ["leetcode"], ago: 10 },
    { p: dsa.id, t: "Binary search on answer — Koko Eating Bananas", s: "done", pr: 3, l: ["leetcode"], ago: 7 },
    {
      p: dsa.id,
      t: "Dynamic programming: 1D patterns (House Robber, Climbing Stairs)",
      s: "in_progress",
      pr: 1,
      l: ["leetcode", "revision"],
      d: "## Plan\n- [x] Climbing Stairs\n- [x] House Robber\n- [ ] House Robber II\n- [ ] Decode Ways\n\n> Key idea: define `dp[i]` precisely before writing transitions.",
      ago: 3,
    },
    { p: dsa.id, t: "Graphs: Number of Islands + Course Schedule (topo sort)", s: "todo", pr: 2, l: ["leetcode"], ago: 2 },
    { p: dsa.id, t: "Heap / priority queue — Top K Frequent, Merge K Lists", s: "todo", pr: 3, l: ["leetcode"], ago: 2 },
    { p: dsa.id, t: "Mock interview with a friend (45 min)", s: "backlog", pr: 2, l: ["mock"], ago: 1 },
    { p: dsa.id, t: "Tries: Implement Trie + Word Search II", s: "backlog", pr: 4, l: ["leetcode"], ago: 1 },
    { p: sys.id, t: "DDIA Chapter 5 — Replication", s: "done", pr: 3, l: ["reading", "notes"], ago: 9 },
    {
      p: sys.id,
      t: "DDIA Chapter 6 — Partitioning",
      s: "in_progress",
      pr: 2,
      l: ["reading"],
      d: "Focus on **rebalancing strategies** and secondary indexes (document- vs term-partitioned).",
      ago: 4,
    },
    { p: sys.id, t: "Design a URL shortener (capacity estimates + API)", s: "todo", pr: 3, l: ["notes"], ago: 3 },
    { p: sys.id, t: "Design a rate limiter — token bucket vs sliding log", s: "todo", pr: 4, ago: 2 },
    { p: sys.id, t: "Consistent hashing deep-dive", s: "backlog", pr: 0, l: ["revision"], ago: 1 },
    { p: llm.id, t: "Read: Attention Is All You Need (again, carefully)", s: "done", pr: 3, l: ["paper"], ago: 8 },
    {
      p: llm.id,
      t: "Reproduce a tiny GPT on Shakespeare (nanoGPT)",
      s: "in_progress",
      pr: 2,
      l: ["paper"],
      d: "Track: loss curve, tokens/sec, effect of context length.\n\n```bash\npython train.py config/train_shakespeare_char.py\n```",
      ago: 5,
    },
    { p: llm.id, t: "Survey: retrieval-augmented generation evaluation", s: "todo", pr: 3, l: ["paper", "reading"], ago: 2 },
    { p: llm.id, t: "Write notes on LoRA vs full fine-tuning", s: "backlog", pr: 4, l: ["notes"], ago: 1 },
  ];

  let number = 100;
  const created: (typeof issues.$inferSelect)[] = [];
  const order: Record<string, number> = {};
  for (const it of items) {
    number++;
    const key = `${it.p}:${it.s}`;
    order[key] = (order[key] ?? 0) + 1;
    const createdAt = now - (it.ago ?? 1) * D - Math.floor(rand() * 6 * H);
    const done = it.s === "done";
    const [row] = await db
      .insert(issues)
      .values({
        number,
        projectId: it.p,
        title: it.t,
        description: it.d ?? "",
        status: it.s,
        priority: it.pr,
        sortOrder: order[key],
        rewardXp: done ? 20 : 0,
        rewardGold: done ? 4 : 0,
        completedAt: done ? createdAt + 2 * D : null,
        createdAt,
        updatedAt: createdAt,
      })
      .returning();
    created.push(row);
    if (it.l?.length) await db.insert(issueLabels).values(it.l.map((n) => ({ issueId: row.id, labelId: L[n] })));
    await db.insert(activities).values({
      type: "issue_created",
      issueId: row.id,
      projectId: row.projectId,
      payload: { title: row.title },
      day: dayKey(createdAt),
      createdAt,
    });
    if (it.s !== "backlog" && it.s !== "todo") {
      const at = createdAt + 6 * H;
      await db.insert(activities).values({
        type: "status",
        issueId: row.id,
        projectId: row.projectId,
        payload: { from: "Todo", to: "In Progress", toKey: "in_progress" },
        day: dayKey(at),
        createdAt: at,
      });
    }
    if (done) {
      const at = createdAt + 2 * D;
      await db.insert(activities).values({
        type: "status",
        issueId: row.id,
        projectId: row.projectId,
        payload: { from: "In Progress", to: "Done", toKey: "done", xp: 20, crit: 1 },
        day: dayKey(at),
        createdAt: at,
      });
    }
  }
  await db.update(settings).set({ issueCounter: number }).where(sql`id = 1`);

  // ── Time entries: ~10 weeks of plausible study history for the heatmap.
  const workable = created.filter((c) => c.status !== "backlog");
  for (let back = 70; back >= 1; back--) {
    const day = addDays(today, -back);
    const skip = rand() < (back > 30 ? 0.35 : 0.15);
    if (skip) continue;
    const sessions = 1 + Math.floor(rand() * 3);
    for (let s = 0; s < sessions; s++) {
      const dur = (15 + Math.floor(rand() * 50)) * 60;
      const startedAt = now - back * D + Math.floor(rand() * 10 * H) - 8 * H;
      // Only attach to issues that existed then; older sessions are project-level focus.
      const candidates = workable.filter((c) => c.createdAt < startedAt);
      const issue = candidates.length ? candidates[Math.floor(rand() * candidates.length)] : null;
      const projectId = issue?.projectId ?? [dsa.id, sys.id, llm.id][Math.floor(rand() * 3)];
      const mode = rand() < 0.5 ? "pomodoro" : "stopwatch";
      await db.insert(timeEntries).values({
        issueId: issue?.id ?? null,
        projectId,
        mode,
        startedAt,
        endedAt: startedAt + dur * 1000,
        durationSec: dur,
        day: dayKey(startedAt),
      });
      await db.insert(activities).values({
        type: "time",
        issueId: issue?.id ?? null,
        projectId,
        payload: { durationSec: dur, mode, xp: Math.floor(dur / 60) },
        day: dayKey(startedAt + dur * 1000),
        createdAt: startedAt + dur * 1000,
      });
    }
  }

  // ── Comments / study takeaways
  const dp = created.find((c) => c.title.startsWith("Dynamic programming"))!;
  const ddia = created.find((c) => c.title.startsWith("DDIA Chapter 6"))!;
  await db.insert(activities).values([
    {
      type: "comment",
      issueId: dp.id,
      projectId: dp.projectId,
      body: "Takeaway: House Robber is just `dp[i] = max(dp[i-1], dp[i-2] + nums[i])` — and it collapses to two variables.",
      day: dayKey(now - 2 * D),
      createdAt: now - 2 * D,
    },
    {
      type: "comment",
      issueId: ddia.id,
      projectId: ddia.projectId,
      body: "Hash partitioning kills range queries; key-range partitioning risks hot spots. Compound keys (Cassandra) are a neat middle ground.",
      day: dayKey(now - D),
      createdAt: now - D,
    },
  ]);

  // ── Modules (Project → Module → Issue → Sub-issue)
  const mods = await db
    .insert(schema.modules)
    .values([
      { projectId: dsa.id, name: "Arrays, two pointers & search", sortOrder: 1, startDay: addDays(today, -14), targetDay: addDays(today, -2) },
      { projectId: dsa.id, name: "Dynamic programming", sortOrder: 2, startDay: addDays(today, -4), targetDay: addDays(today, 10) },
      { projectId: dsa.id, name: "Graphs, heaps & tries", sortOrder: 3, targetDay: addDays(today, 21) },
      { projectId: sys.id, name: "DDIA · Part II (Distributed data)", sortOrder: 1, targetDay: addDays(today, 7) },
      { projectId: sys.id, name: "Classic interview designs", sortOrder: 2 },
      { projectId: llm.id, name: "Foundations", sortOrder: 1 },
    ])
    .returning();
  const M = (name: string) => mods.find((m) => m.name.startsWith(name))!.id;
  const place: [string, number][] = [
    ["Sliding window", M("Arrays")],
    ["Two pointers", M("Arrays")],
    ["Binary search", M("Arrays")],
    ["Dynamic programming", M("Dynamic")],
    ["Graphs:", M("Graphs")],
    ["Heap", M("Graphs")],
    ["Tries", M("Graphs")],
    ["DDIA Chapter 5", M("DDIA")],
    ["DDIA Chapter 6", M("DDIA")],
    ["Design a URL", M("Classic")],
    ["Design a rate", M("Classic")],
    ["Consistent hashing", M("DDIA")],
    ["Read: Attention", M("Foundations")],
    ["Reproduce a tiny GPT", M("Foundations")],
  ];
  for (const [prefix, moduleId] of place) {
    const it = created.find((c) => c.title.startsWith(prefix));
    if (it) await db.update(issues).set({ moduleId }).where(sql`id = ${it.id}`);
  }
  const due: [string, number][] = [
    ["Graphs:", 1],
    ["Design a URL", 0],
    ["Survey: retrieval", 4],
    ["Mock interview", -1],
  ];
  for (const [prefix, n] of due) {
    const it = created.find((c) => c.title.startsWith(prefix));
    if (it) await db.update(issues).set({ dueDay: addDays(today, n) }).where(sql`id = ${it.id}`);
  }

  // Sub-issues of the DP issue.
  const subs = [
    { t: "House Robber II (circular)", s: "done" },
    { t: "Decode Ways", s: "in_progress" },
    { t: "Coin Change (unbounded knapsack)", s: "todo" },
  ];
  for (const [k, x] of subs.entries()) {
    number++;
    const createdAt = now - 2 * D + k * H;
    await db.insert(issues).values({
      number,
      projectId: dp.projectId,
      moduleId: M("Dynamic"),
      parentId: dp.id,
      title: x.t,
      status: x.s,
      priority: 3,
      sortOrder: 100 + k,
      rewardXp: x.s === "done" ? 20 : 0,
      completedAt: x.s === "done" ? createdAt + D : null,
      createdAt,
      updatedAt: createdAt,
    });
  }
  await db.update(settings).set({ issueCounter: number }).where(sql`id = 1`);

  // Spaced-repetition cards for things already studied.
  const cards: [string, number, number, number][] = [
    // title prefix, due in N days, interval, reps
    ["Sliding window", 0, 3, 2],
    ["Two pointers", 0, 1, 1],
    ["DDIA Chapter 5", -1, 6, 3],
    ["Binary search", 2, 3, 2],
    ["Read: Attention", 5, 8, 3],
  ];
  for (const [prefix, n, interval, reps] of cards) {
    const it = created.find((c) => c.title.startsWith(prefix));
    if (!it) continue;
    await db.insert(schema.reviews).values({
      issueId: it.id,
      dueDay: addDays(today, n),
      intervalDays: interval,
      reps,
      ease: 2.5,
      lastReviewedAt: now - interval * D,
      createdAt: now - 10 * D,
    });
    for (let r = 0; r < reps; r++) {
      await db.insert(schema.reviewLogs).values({ issueId: it.id, rating: r === 0 && reps > 2 ? 1 : 3, intervalDays: interval, xp: 7, day: addDays(today, -interval - r * 2) });
    }
  }

  // ── Habits, dailies, to-dos
  const hs = await db
    .insert(habits)
    .values([
      { type: "habit", title: "Solved an extra LeetCode problem", difficulty: "medium", up: true, down: false, sortOrder: 1, streak: 2, bestStreak: 5, lastUpDay: addDays(today, -1) },
      { type: "habit", title: "Deep work block (no phone)", difficulty: "easy", up: true, down: false, sortOrder: 2 },
      { type: "habit", title: "Doomscrolled instead of studying", difficulty: "easy", up: false, down: true, sortOrder: 3 },
      { type: "daily", title: "Solve 2 LeetCode problems", notes: "One medium minimum", difficulty: "medium", sortOrder: 1, streak: 4, bestStreak: 9, createdAt: now - 30 * D },
      { type: "daily", title: "Read 10 pages", notes: "DDIA or a paper", difficulty: "easy", sortOrder: 2, streak: 6, bestStreak: 12, createdAt: now - 30 * D },
      { type: "daily", title: "Review Anki flashcards", difficulty: "trivial", sortOrder: 3, streak: 2, bestStreak: 20, createdAt: now - 30 * D },
      { type: "daily", title: "Weekly retro & plan", difficulty: "easy", repeatDays: 1, sortOrder: 4, createdAt: now - 30 * D },
      { type: "todo", title: "Set up Anki deck for DP patterns", difficulty: "easy", sortOrder: 1 },
      { type: "todo", title: "Book a mock interview slot", difficulty: "medium", sortOrder: 2 },
      { type: "todo", title: "Clean up notes folder", difficulty: "trivial", sortOrder: 3 },
    ])
    .returning();
  // A few historic daily logs so streaks feel real.
  for (const h of hs.filter((h) => h.type === "daily" && h.streak > 0)) {
    for (let i = 1; i <= h.streak; i++) {
      await db.insert(habitLogs).values({ habitId: h.id, day: addDays(today, -i), delta: 1, xp: 12, gold: 2 });
    }
  }

  // ── Rewards
  await db.insert(rewards).values([
    { title: "Health Potion", notes: "Restores 15 HP", icon: "🧪", cost: 25, kind: "potion", sortOrder: 0 },
    { title: "1 hour guilt-free gaming", icon: "🎮", cost: 40, sortOrder: 1 },
    { title: "Order biryani", icon: "🍛", cost: 80, sortOrder: 2 },
    { title: "Movie night", icon: "🎬", cost: 120, sortOrder: 3 },
    { title: "Sleep in tomorrow", icon: "😴", cost: 60, sortOrder: 4 },
    { title: "New book of my choice", icon: "📚", cost: 250, sortOrder: 5 },
  ]);

  // ── Player
  await db
    .insert(player)
    .values({ id: 1, name: "Demo", totalXp: 640, maxLevel: 4, gold: 72, hp: 42, maxHp: 50, streak: 4, bestStreak: 11, lastCronDay: today })
    .onConflictDoUpdate({
      target: player.id,
      set: { name: "Demo", totalXp: 640, maxLevel: 4, gold: 72, hp: 42, streak: 4, bestStreak: 11, lastCronDay: today, qualifiedDay: null },
    });
}
