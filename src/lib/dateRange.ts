// Calendar-date helpers for DATE_RANGE polls. Dates are plain "YYYY-MM-DD"
// strings (no timezone). All arithmetic goes through Date.UTC / getUTC*, never
// local-time getters, so results are identical on the server and the client
// (no DST shifts, no SSR hydration mismatches).
//
// This file only does `import type` from grid.ts (erased at compile time) and
// keeps its own weekday order, so grid.ts can import these functions at
// runtime without creating an import cycle.

import type { Day } from "./grid";

// Max inclusive span from the earliest to the latest chosen date; keeps the
// grid and CSV a sane width.
export const MAX_RANGE_DAYS = 62;

// Upper bound on how many dates we'll even look at in untrusted input.
const MAX_RAW_DATES = 500;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Indexed by Date#getUTCDay() (0 = Sunday). Mirrors ALL_DAYS in grid.ts.
const WEEKDAYS_BY_UTC_INDEX: Day[] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const MONTH_ABBREVS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function toUtcMs(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): string {
  const date = new Date(ms);
  const y = String(date.getUTCFullYear()).padStart(4, "0");
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Strict YYYY-MM-DD that is also a real calendar date (rejects 2026-02-30). */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  // Date.UTC rolls invalid days over (Feb 30 -> Mar 2), so a round trip catches them.
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function addDays(iso: string, n: number): string {
  return fromUtcMs(toUtcMs(iso) + n * MS_PER_DAY);
}

/** Number of dates from start to end, both inclusive. end < start gives <= 0. */
export function daysBetweenInclusive(start: string, end: string): number {
  return Math.round((toUtcMs(end) - toUtcMs(start)) / MS_PER_DAY) + 1;
}

export function weekdayOf(iso: string): Day {
  return WEEKDAYS_BY_UTC_INDEX[new Date(toUtcMs(iso)).getUTCDay()];
}

/** Every date in [start, end] whose weekday is in `days`, ascending. */
export function datesInRange(start: string, end: string, days: readonly string[]): string[] {
  const count = daysBetweenInclusive(start, end);
  const dates: string[] = [];
  for (let i = 0; i < count; i++) {
    const date = addDays(start, i);
    if (days.includes(weekdayOf(date))) dates.push(date);
  }
  return dates;
}

function parts(iso: string): { year: number; month: string; day: number } {
  const [y, m, d] = iso.split("-").map(Number);
  return { year: y, month: MONTH_ABBREVS[m - 1], day: d };
}

/** "Dec 21" */
export function formatShortDate(iso: string): string {
  const { month, day } = parts(iso);
  return `${month} ${day}`;
}

/**
 * "Dec 21, 2026 – Jan 3, 2027", "Dec 21 – Dec 30, 2026" within one year, or
 * just "Dec 21, 2026" when start and end are the same date.
 */
export function formatDateRange(start: string, end: string): string {
  const s = parts(start);
  const e = parts(end);
  if (start === end) return `${formatShortDate(start)}, ${s.year}`;
  if (s.year === e.year) return `${formatShortDate(start)} – ${formatShortDate(end)}, ${e.year}`;
  return `${formatShortDate(start)}, ${s.year} – ${formatShortDate(end)}, ${e.year}`;
}

/** "December 2026" for a 1-based month. */
export function formatMonthYear(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/** The (year, 1-based month) that is `delta` months from the given one. */
export function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  // Date.UTC normalizes month overflow in either direction (month 12 -> next January).
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

/**
 * Cells of a Monday-first month grid for a 1-based month: each is a date, or
 * null for the blanks before the 1st and after the last day, so the length is
 * always a whole number of weeks.
 */
export function monthDates(year: number, month: number): (string | null)[] {
  const first = fromUtcMs(Date.UTC(year, month - 1, 1));
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // getUTCDay is Sunday-based; shift so Monday = 0.
  const leading = (new Date(toUtcMs(first)).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: leading }, () => null);
  for (let i = 0; i < count; i++) cells.push(addDays(first, i));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/**
 * Validates untrusted input as a list of dates: returns the deduped,
 * ascending list, or null if it isn't an array of valid YYYY-MM-DD strings.
 * The length is capped first so a huge payload can't burn CPU.
 */
export function normalizeDates(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_RAW_DATES) return null;
  if (!raw.every(isIsoDate)) return null;
  // ISO dates sort correctly as plain strings.
  return [...new Set<string>(raw)].sort();
}

/**
 * Today's date from the *local* clock. Intentionally local (unlike everything
 * else here): it's only used for UI defaults, where the user's own "today" is
 * what they expect.
 */
export function todayIso(): string {
  const now = new Date();
  const y = String(now.getFullYear()).padStart(4, "0");
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
