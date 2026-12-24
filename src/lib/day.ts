/** Day keys ("YYYY-MM-DD") in the app timezone. Used for streaks, dailies & heatmap. */

export function appTimeZone(): string {
  return process.env.APP_TIMEZONE || process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
    fmtCache.set(tz, f);
  }
  return f;
}

export function dayKey(ts: number = Date.now(), tz: string = appTimeZone()): string {
  return fmt(tz).format(new Date(ts));
}

/** Pure calendar arithmetic on day keys (no timezone involved). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function weekdayOf(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function daysBetween(a: string, b: string): number {
  const pa = a.split("-").map(Number);
  const pb = b.split("-").map(Number);
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86_400_000);
}

/** Monday-start week containing `day`. */
export function weekStart(day: string): string {
  const wd = weekdayOf(day);
  return addDays(day, -((wd + 6) % 7));
}

export function isDueOn(repeatDays: number, day: string): boolean {
  return (repeatDays & (1 << weekdayOf(day))) !== 0;
}
