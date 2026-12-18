"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { ALL_DAYS, formatLongDate } from "@/lib/grid";
import {
  MAX_RANGE_DAYS,
  addMonths,
  datesInRange,
  daysBetweenInclusive,
  formatDateRange,
  formatMonthYear,
  isIsoDate,
  monthDates,
  todayIso,
} from "@/lib/dateRange";
import { CHIP_BASE, chipClasses } from "./chipStyles";

interface DateSelectorProps {
  value: string[]; // sorted ascending "YYYY-MM-DD"
  onChange: (next: string[]) => void;
}

interface ViewedMonth {
  year: number;
  month: number; // 1-12
}

const inputClasses =
  "rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800";

// "Today" comes from the browser's local clock, which can differ from the
// server's, so it must not be read during SSR. useSyncExternalStore gives
// null on the server (and during hydration) and the real date afterwards,
// without a setState-in-effect.
const subscribeNever = () => () => {};
const getServerToday = () => null;

function monthOf(iso: string): ViewedMonth {
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) };
}

export default function DateSelector({ value, onChange }: DateSelectorProps) {
  const id = useId();
  const today = useSyncExternalStore(subscribeNever, todayIso, getServerToday);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [weekdays, setWeekdays] = useState<string[]>([...ALL_DAYS]);
  const [fillError, setFillError] = useState<string | null>(null);
  // Month the user navigated to; until they do, follow the selection, then today.
  const [viewed, setViewed] = useState<ViewedMonth | null>(null);

  const shown = viewed ?? (value.length > 0 ? monthOf(value[0]) : today ? monthOf(today) : null);
  const selected = new Set(value);
  const spanDays = value.length > 0 ? daysBetweenInclusive(value[0], value[value.length - 1]) : 0;

  function toggleWeekday(day: string) {
    setWeekdays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  function toggleDate(date: string) {
    onChange(selected.has(date) ? value.filter((d) => d !== date) : [...value, date].sort());
  }

  function handleAddRange() {
    // Validate before calling datesInRange, which loops once per day in the range.
    if (!isIsoDate(from) || !isIsoDate(to)) {
      setFillError("Pick both a start and an end date.");
      return;
    }
    if (daysBetweenInclusive(from, to) < 1) {
      setFillError("The end date must be on or after the start date.");
      return;
    }
    if (daysBetweenInclusive(from, to) > MAX_RANGE_DAYS) {
      setFillError(`A range can span at most ${MAX_RANGE_DAYS} days.`);
      return;
    }
    if (weekdays.length === 0) {
      setFillError("Select at least one weekday.");
      return;
    }
    const added = datesInRange(from, to, weekdays);
    if (added.length === 0) {
      setFillError("No dates in that range fall on the selected weekdays.");
      return;
    }
    setFillError(null);
    onChange([...new Set([...value, ...added])].sort());
    setViewed(monthOf(added[0]));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-700">
        <p className="mb-2 text-xs font-medium text-neutral-500 dark:text-neutral-400">Quick fill a range</p>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor={`${id}-from`} className="mb-1 block text-xs text-neutral-500 dark:text-neutral-400">
              From
            </label>
            <input
              id={`${id}-from`}
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className={inputClasses}
            />
          </div>
          <div>
            <label htmlFor={`${id}-to`} className="mb-1 block text-xs text-neutral-500 dark:text-neutral-400">
              To
            </label>
            <input
              id={`${id}-to`}
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className={inputClasses}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {ALL_DAYS.map((day) => (
            <button
              type="button"
              key={day}
              aria-pressed={weekdays.includes(day)}
              onClick={() => toggleWeekday(day)}
              className={`${CHIP_BASE} px-2.5 py-1 ${chipClasses(weekdays.includes(day))}`}
            >
              {day}
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={handleAddRange}
            className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            Add dates
          </button>
          {fillError && <p className="text-sm text-rose-600 dark:text-rose-400">{fillError}</p>}
        </div>
      </div>

      <div className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-700">
        {shown ? (
          <>
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setViewed(addMonths(shown.year, shown.month, -1))}
                className={`${CHIP_BASE} px-2.5 py-1 ${chipClasses(false)}`}
              >
                ‹
              </button>
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {formatMonthYear(shown.year, shown.month)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setViewed(addMonths(shown.year, shown.month, 1))}
                className={`${CHIP_BASE} px-2.5 py-1 ${chipClasses(false)}`}
              >
                ›
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {ALL_DAYS.map((day) => (
                <div key={day} className="py-1 text-center text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  {day}
                </div>
              ))}
              {monthDates(shown.year, shown.month).map((date, i) =>
                date === null ? (
                  <div key={`blank-${i}`} />
                ) : (
                  <button
                    type="button"
                    key={date}
                    aria-pressed={selected.has(date)}
                    aria-label={formatLongDate(date)}
                    onClick={() => toggleDate(date)}
                    className={`${CHIP_BASE} h-9 outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 ${chipClasses(selected.has(date))} ${date === today ? "ring-1 ring-neutral-400 dark:ring-neutral-500" : ""}`}
                  >
                    {Number(date.slice(8, 10))}
                  </button>
                ),
              )}
            </div>
          </>
        ) : (
          // Server render: today is unknown, so hold the space instead of guessing a month.
          <div aria-hidden className="h-64 animate-pulse rounded-lg bg-neutral-100 dark:bg-neutral-800" />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-600 dark:text-neutral-400">
        <span>
          {value.length === 0
            ? "No dates selected"
            : `${value.length} ${value.length === 1 ? "date" : "dates"} selected · ${formatDateRange(value[0], value[value.length - 1])}`}
        </span>
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-sm font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-600 dark:text-neutral-100 dark:hover:text-neutral-300"
          >
            Clear
          </button>
        )}
      </div>
      {spanDays > MAX_RANGE_DAYS && (
        <p className="text-sm text-amber-600 dark:text-amber-400">
          All dates must fall within a {MAX_RANGE_DAYS}-day window.
        </p>
      )}
    </div>
  );
}
