// Core grid vocabulary shared by the respondent grid, admin previews, and
// CSV export. Keeping this in one place is what keeps the export schema
// (Section 5 of the spec) honest as the single source of truth.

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

export function cellKey(day: string, hour: number): string {
  return `${day}_${hour}`;
}

export function pad2(n: number): number | string {
  return n < 10 ? `0${n}` : n;
}

/** Column name for a single hour block, e.g. Mon_09-10. */
export function slotColumnName(day: string, hour: number): string {
  return `${day}_${pad2(hour)}-${pad2(hour + 1)}`;
}

export function formatHourLabel(hour: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const suffix = hour < 12 || hour === 24 ? "am" : "pm";
  return `${h12}${suffix}`;
}

export function formatHourRange(hour: number): string {
  return `${formatHourLabel(hour)} – ${formatHourLabel(hour + 1)}`;
}

/** Poll config subset needed to derive grid shape (days actually used, hour range). */
export interface GridConfig {
  days: string[]; // any order/subset of ALL_DAYS
  startHour: number;
  endHour: number;
}

/** Days from the config, normalized to canonical Mon->Sun order. */
export function orderedDays(config: GridConfig): Day[] {
  return ALL_DAYS.filter((d) => config.days.includes(d));
}

export function hoursOf(config: GridConfig): number[] {
  const hours: number[] = [];
  for (let h = config.startHour; h < config.endHour; h++) hours.push(h);
  return hours;
}

/** All cell keys for a config, in day-major then hour-minor order. */
export function allCellKeys(config: GridConfig): string[] {
  const days = orderedDays(config);
  const hours = hoursOf(config);
  const keys: string[] = [];
  for (const day of days) {
    for (const hour of hours) keys.push(cellKey(day, hour));
  }
  return keys;
}

export function stateAt(grid: GridValue, day: string, hour: number): GridState {
  return grid[cellKey(day, hour)] ?? "not_available";
}
