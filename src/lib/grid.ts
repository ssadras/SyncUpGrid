// Core grid vocabulary shared by the respondent grid, admin previews, and
// CSV export. Keeping this in one place is what keeps the export schema
// (Section 5 of the spec) honest as the single source of truth.
//
// A poll has one of two modes. WEEKLY columns are weekday codes (Mon..Sun);
// DATES columns are concrete calendar dates ("2026-12-21") picked by the
// poll's creator. Everything downstream
// works on opaque column keys, so it doesn't care which mode produced them.

import { formatDateRange, formatShortDate, normalizeDates, weekdayOf } from "./dateRange";

export const ALL_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type Day = (typeof ALL_DAYS)[number];

export const DAY_FULL_NAMES: Record<Day, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

export type GridState = "not_available" | "fully_available" | "not_preferable";

// Click/drag cycle order, per spec: not available -> fully available -> not preferable -> not available.
export const STATE_CYCLE: GridState[] = ["not_available", "fully_available", "not_preferable"];

export function nextState(state: GridState): GridState {
  const idx = STATE_CYCLE.indexOf(state);
  return STATE_CYCLE[(idx + 1) % STATE_CYCLE.length];
}

// Exact wording required by the CSV export contract (Section 5) — do not
// change casing/wording, downstream tooling matches on these strings.
export const STATE_CSV_LABEL: Record<GridState, string> = {
  fully_available: "Fully available",
  not_preferable: "Not preferable",
  not_available: "Not available",
};

export type GridValue = Record<string, GridState>;

export function cellKey(column: string, hour: number): string {
  return `${column}_${hour}`;
}

export function pad2(n: number): number | string {
  return n < 10 ? `0${n}` : n;
}

/** Column name for a single hour block, e.g. Mon_09-10 or 2026-12-21_09-10. */
export function slotColumnName(column: string, hour: number): string {
  return `${column}_${pad2(hour)}-${pad2(hour + 1)}`;
}

export function formatHourLabel(hour: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const suffix = hour < 12 || hour === 24 ? "am" : "pm";
  return `${h12}${suffix}`;
}

export function formatHourRange(hour: number): string {
  return `${formatHourLabel(hour)} – ${formatHourLabel(hour + 1)}`;
}

export type PollMode = "WEEKLY" | "DATES";
export const POLL_MODES: readonly PollMode[] = ["WEEKLY", "DATES"];

/** Poll config subset needed to derive grid shape (columns actually used, hour range). */
export interface GridConfig {
  mode: PollMode;
  days: string[]; // any order/subset of ALL_DAYS; ignored in DATES mode
  dates: string[] | null; // DATES only, "YYYY-MM-DD"
  startHour: number;
  endHour: number;
}

/** Days from the config, normalized to canonical Mon->Sun order. */
export function orderedDays(config: GridConfig): Day[] {
  return ALL_DAYS.filter((d) => config.days.includes(d));
}

/** One grid column: a weekday (WEEKLY) or a calendar date (DATES). */
export interface GridColumn {
  key: string; // used in cell keys and CSV column names: "Mon" or "2026-12-21"
  label: string; // header text: "Mon"
  sublabel: string | null; // second header line: "Dec 21" (dates only)
  fullLabel: string; // for tooltips / screen readers: "Monday" or "Monday, Dec 21, 2026"
}

/** "Friday, Dec 18, 2026" — lives here rather than dateRange.ts since it needs DAY_FULL_NAMES. */
export function formatLongDate(iso: string): string {
  return `${DAY_FULL_NAMES[weekdayOf(iso)]}, ${formatShortDate(iso)}, ${iso.slice(0, 4)}`;
}

/** Columns for a config, in display/export order. */
export function gridColumns(config: GridConfig): GridColumn[] {
  if (config.mode === "DATES") {
    // Defensive: a malformed row shouldn't crash rendering, just show no columns.
    return (normalizeDates(config.dates) ?? []).map((date) => {
      const day = weekdayOf(date);
      return {
        key: date,
        label: day,
        sublabel: formatShortDate(date),
        fullLabel: formatLongDate(date),
      };
    });
  }
  return orderedDays(config).map((day) => ({
    key: day,
    label: day,
    sublabel: null,
    fullLabel: DAY_FULL_NAMES[day],
  }));
}

export function hoursOf(config: GridConfig): number[] {
  const hours: number[] = [];
  for (let h = config.startHour; h < config.endHour; h++) hours.push(h);
  return hours;
}

/** All cell keys for a config, in column-major then hour-minor order. */
export function allCellKeys(config: GridConfig): string[] {
  const columns = gridColumns(config);
  const hours = hoursOf(config);
  const keys: string[] = [];
  for (const column of columns) {
    for (const hour of hours) keys.push(cellKey(column.key, hour));
  }
  return keys;
}

export function stateAt(grid: GridValue, column: string, hour: number): GridState {
  return grid[cellKey(column, hour)] ?? "not_available";
}

/**
 * Keeps only entries that are real cells of this poll with a valid state, so
 * a client can't stash arbitrary keys/values in a response. Returns null when
 * the input isn't a plain object at all.
 */
export function sanitizeGrid(config: GridConfig, raw: unknown): GridValue | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const grid: GridValue = {};
  for (const key of allCellKeys(config)) {
    // Own properties only, so inherited keys like "__proto__" can't leak in.
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    const value = input[key];
    if (typeof value === "string" && (STATE_CYCLE as string[]).includes(value)) {
      grid[key] = value as GridState;
    }
  }
  return grid;
}

/** Human summary of a poll's schedule for the dashboard. */
export function describeSchedule(config: GridConfig): string {
  const hours = `${config.startHour}:00–${config.endHour}:00`;
  if (config.mode === "DATES") {
    const dates = normalizeDates(config.dates) ?? [];
    if (dates.length === 0) return hours;
    const span = formatDateRange(dates[0], dates[dates.length - 1]);
    return `${span} · ${dates.length} ${dates.length === 1 ? "date" : "dates"} · ${hours}`;
  }
  return `${orderedDays(config).join(", ")} · ${hours}`;
}
