// Shared by NewPollForm and DateSelector so every toggle chip on the
// new-poll page (poll type, weekdays, calendar dates) looks the same.
export const CHIP_BASE = "rounded-lg border text-sm font-medium transition-colors";

export function chipClasses(selected: boolean): string {
  return selected
    ? "border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
    : "border-neutral-300 text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-800";
}
