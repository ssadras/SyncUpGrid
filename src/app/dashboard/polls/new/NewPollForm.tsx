"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ALL_DAYS, PollMode } from "@/lib/grid";
import { MAX_RANGE_DAYS, daysBetweenInclusive } from "@/lib/dateRange";
import DateSelector from "./DateSelector";
import { CHIP_BASE, chipClasses } from "./chipStyles";
import { MAX_PASSWORD_LENGTH, MAX_TITLE_LENGTH } from "@/lib/limits";

const HOURS = Array.from({ length: 25 }, (_, i) => i); // 0..24

const MODE_OPTIONS: { value: PollMode; label: string }[] = [
  { value: "WEEKLY", label: "Weekly (recurring)" },
  { value: "DATES", label: "Specific dates" },
];

export default function NewPollForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<PollMode>("WEEKLY");
  const [days, setDays] = useState<string[]>([...ALL_DAYS]);
  const [dates, setDates] = useState<string[]>([]);
  const [startHour, setStartHour] = useState(9);
  const [endHour, setEndHour] = useState(21);
  const [expectedCount, setExpectedCount] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function toggleDay(day: string) {
    setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Give the poll a title.");
      return;
    }
    if (mode === "WEEKLY" && days.length === 0) {
      setError("Select at least one day.");
      return;
    }
    if (mode === "DATES") {
      if (dates.length === 0) {
        setError("Pick at least one date.");
        return;
      }
      if (daysBetweenInclusive(dates[0], dates[dates.length - 1]) > MAX_RANGE_DAYS) {
        setError(`All dates must fall within a ${MAX_RANGE_DAYS}-day window.`);
        return;
      }
    }
    if (endHour <= startHour) {
      setError("End hour must be after start hour.");
      return;
    }
    if (password && password.length < 4) {
      setError("Password must be at least 4 characters (or leave it blank for no password).");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          mode,
          ...(mode === "WEEKLY" ? { days } : { dates }),
          startHour,
          endHour,
          expectedCount: expectedCount === "" ? null : Number(expectedCount),
          password: password || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not create poll.");
        setSubmitting(false);
        return;
      }
      router.push(`/dashboard/polls/${data.poll.id}`);
    } catch {
      setError("Network error — please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-6 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900"
    >
      <div>
        <label htmlFor="title" className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
          Poll title
        </label>
        <input
          id="title"
          type="text"
          value={title}
          maxLength={MAX_TITLE_LENGTH}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Team weekly availability"
          className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800"
        />
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">Poll type</span>
        <div className="flex flex-wrap gap-2">
          {MODE_OPTIONS.map((option) => (
            <button
              type="button"
              key={option.value}
              aria-pressed={mode === option.value}
              onClick={() => setMode(option.value)}
              className={`${CHIP_BASE} px-3 py-1.5 ${chipClasses(mode === option.value)}`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-neutral-400">
          {mode === "WEEKLY"
            ? "Respondents fill in a recurring week, Monday to Sunday."
            : `Respondents fill in availability for the exact dates you pick (within a ${MAX_RANGE_DAYS}-day window).`}
        </p>
      </div>

      {mode === "WEEKLY" ? (
        <div>
          <span className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">Days</span>
          <div className="flex flex-wrap gap-2">
            {ALL_DAYS.map((day) => (
              <button
                type="button"
                key={day}
                onClick={() => toggleDay(day)}
                className={`${CHIP_BASE} px-3 py-1.5 ${chipClasses(days.includes(day))}`}
              >
                {day}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <span className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">Dates</span>
          <DateSelector
            value={dates}
            onChange={(next) => {
              setDates(next);
              setError(null); // a "pick a date" / window error is stale once the selection changes
            }}
          />
        </div>
      )}

      <div className="flex gap-4">
        <div className="flex-1">
          <label htmlFor="startHour" className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
            Start hour
          </label>
          <select
            id="startHour"
            value={startHour}
            onChange={(e) => setStartHour(Number(e.target.value))}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800"
          >
            {HOURS.slice(0, 24).map((h) => (
              <option key={h} value={h}>
                {h.toString().padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label htmlFor="endHour" className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
            End hour
          </label>
          <select
            id="endHour"
            value={endHour}
            onChange={(e) => setEndHour(Number(e.target.value))}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800"
          >
            {HOURS.slice(1).map((h) => (
              <option key={h} value={h}>
                {h.toString().padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="expectedCount"
          className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300"
        >
          Expected respondents <span className="font-normal text-neutral-400">(optional)</span>
        </label>
        <input
          id="expectedCount"
          type="number"
          min={0}
          value={expectedCount}
          onChange={(e) => setExpectedCount(e.target.value)}
          placeholder="e.g. 20"
          className="w-full max-w-[10rem] rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800"
        />
      </div>

      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
          Password <span className="font-normal text-neutral-400">(optional)</span>
        </label>
        <input
          id="password"
          type="text"
          value={password}
          maxLength={MAX_PASSWORD_LENGTH}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Leave blank for no password"
          className="w-full max-w-xs rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800"
        />
        <p className="mt-1 text-xs text-neutral-400">
          If set, respondents must enter this once before they can view or fill the grid. The link itself
          still works as the primary access control — this is an extra layer if you&apos;re worried about
          the link being forwarded.
        </p>
      </div>

      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="self-start rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-700 disabled:opacity-50 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
      >
        {submitting ? "Creating…" : "Create & get link"}
      </button>
    </form>
  );
}
