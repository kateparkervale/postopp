/**
 * Central-time boundaries. The single source of truth for "today" and
 * "this month" anywhere in this app.
 *
 * WHY THIS EXISTS
 * Kate is in Central. The server runs in UTC. Between roughly 7:00 PM and
 * midnight Central, UTC has ALREADY rolled to the next calendar day, so every
 * one of these is wrong for those five hours every single night:
 *
 *   new Date().toISOString().slice(0, 10)          // "today"  -> tomorrow
 *   Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) // month start -> next month
 *   d.setHours(0, 0, 0, 0)                          // uses the SERVER's zone
 *
 * On 2026-07-31 at 9:00 PM Central the money page showed $0 collected for July,
 * because UTC was already 2026-08-01 and the month window opened at 7:00 PM
 * that evening. Same class of bug hits "today's tasks", calendar highlighting,
 * usage counters, and daily engagement counts.
 *
 * Use ctDayKey / ctMonthKey for display and grouping, and the *BoundsUtc
 * helpers when you need real UTC instants to query or compare against.
 */

const TZ = "America/Chicago";

/** Calendar date (YYYY-MM-DD) for an instant, in Central. */
export function ctDayKey(at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Calendar month (YYYY-MM) for an instant, in Central. */
export function ctMonthKey(at: Date = new Date()): string {
  return ctDayKey(at).slice(0, 7);
}

/** First day of the Central month containing `at`, as YYYY-MM-01. */
export function ctMonthStartDate(at: Date = new Date()): string {
  return `${ctMonthKey(at)}-01`;
}

/**
 * Offset of Central from UTC in minutes AT A GIVEN INSTANT, negative because
 * Central is behind UTC (-300 during CDT, -360 during CST). Computed rather
 * than hardcoded: a fixed offset is wrong for half the year.
 */
function ctOffsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asIfUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour") % 24, g("minute"), g("second"));
  return (asIfUtc - at.getTime()) / 60_000;
}

/**
 * The real UTC instant of Central midnight starting `dayKey` (YYYY-MM-DD).
 *
 * Two passes on purpose. The offset itself depends on the instant, so we guess
 * with the offset at naive UTC midnight, then re-read the offset at that guess.
 * This keeps DST changeover days correct, which matters: 2026-11-01 is both the
 * first of a month and the day CDT ends.
 */
export function ctMidnightUtc(dayKey: string): Date {
  const naive = Date.parse(`${dayKey}T00:00:00.000Z`);
  let ts = naive - ctOffsetMinutes(new Date(naive)) * 60_000;
  ts = naive - ctOffsetMinutes(new Date(ts)) * 60_000;
  return new Date(ts);
}

/** Start (inclusive) and end (inclusive) UTC instants of a Central day. */
export function ctDayBoundsUtc(at: Date = new Date()): { dayKey: string; start: Date; end: Date } {
  const dayKey = ctDayKey(at);
  const start = ctMidnightUtc(dayKey);
  // +36h lands safely inside the next day even across a DST shift.
  const nextKey = ctDayKey(new Date(start.getTime() + 36 * 3_600_000));
  return { dayKey, start, end: new Date(ctMidnightUtc(nextKey).getTime() - 1) };
}

/** Start (inclusive) and end (inclusive) UTC instants of a Central month. */
export function ctMonthBoundsUtc(at: Date = new Date()): { monthKey: string; start: Date; end: Date } {
  const monthKey = ctMonthKey(at);
  const start = ctMidnightUtc(`${monthKey}-01`);
  // +40 days lands inside the following month for every month length.
  const nextKey = ctMonthKey(new Date(start.getTime() + 40 * 86_400_000));
  return { monthKey, start, end: new Date(ctMidnightUtc(`${nextKey}-01`).getTime() - 1) };
}

/** Unix seconds at the start of the current Central month. For Stripe queries. */
export function ctMonthStartSeconds(at: Date = new Date()): number {
  return Math.floor(ctMonthBoundsUtc(at).start.getTime() / 1000);
}

/**
 * UTC instant at the start of the Central day `n` days before `at`.
 * Uses Date.UTC calendar arithmetic on the plain date components, which is
 * DST-safe, rather than subtracting n * 24h from an instant (that lands on
 * 11pm or 1am across a DST changeover and silently shifts the bucket).
 */
export function ctDaysAgoStartUtc(n: number, at: Date = new Date()): Date {
  const [y, m, d] = ctDayKey(at).split("-").map(Number);
  return ctMidnightUtc(new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10));
}
