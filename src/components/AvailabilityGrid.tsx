"use client";

import { Fragment, useEffect, useRef } from "react";
import {
  DAY_FULL_NAMES,
  Day,
  GridConfig,
  GridState,
  GridValue,
  cellKey,
  formatHourLabel,
  formatHourRange,
  hoursOf,
  nextState,
  orderedDays,
  stateAt,
} from "@/lib/grid";
import { STATE_CLASSES } from "./gridStyles";

interface AvailabilityGridProps {
  config: GridConfig;
  value: GridValue;
  onChange?: (next: GridValue) => void;
  readOnly?: boolean;
}

/**
 * Days-as-columns / hours-as-rows availability grid.
 *
 * Interaction: pointerdown on a cell computes that cell's *next* cycle
 * state and applies it; if the pointer then drags (mouse) or swipes
 * (touch) over other cells, every cell it passes over is set to that same
 * target state, regardless of its prior state. Works for mouse and touch
 * via the unified Pointer Events API.
 */
export default function AvailabilityGrid({ config, value, onChange, readOnly = false }: AvailabilityGridProps) {
  const days = orderedDays(config);
  const hours = hoursOf(config);
  const editable = !readOnly && !!onChange;

  // Pointer handlers below are bound once (empty-deps effect) and always need
  // the latest value, so mirror it into a ref rather than closing over props.
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const dragRef = useRef<{ target: GridState } | null>(null);
  const lastKeyRef = useRef<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  function applyState(key: string, state: GridState) {
    if (!onChange) return;
    if (valueRef.current[key] === state) return;
    onChange({ ...valueRef.current, [key]: state });
  }

  function handlePointerDown(day: Day, hour: number) {
    if (!editable) return;
    const key = cellKey(day, hour);
    const target = nextState(stateAt(valueRef.current, day, hour));
    dragRef.current = { target };
    lastKeyRef.current = key;
    applyState(key, target);

    const handlePointerMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const cellEl = el?.closest<HTMLElement>("[data-cell-key]");
      if (!cellEl || !gridRef.current?.contains(cellEl)) return;
      const cellKeyAttr = cellEl.dataset.cellKey!;
      if (cellKeyAttr === lastKeyRef.current) return;
      lastKeyRef.current = cellKeyAttr;
      applyState(cellKeyAttr, dragRef.current.target);
    };

    const endDrag = () => {
      dragRef.current = null;
      lastKeyRef.current = null;
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  }

  return (
    <div
      ref={gridRef}
      className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-900"
    >
      <div
        className="grid select-none"
        style={{
          gridTemplateColumns: `44px repeat(${days.length}, minmax(40px, 1fr))`,
        }}
      >
        <div className="sticky top-0 left-0 z-20 bg-white dark:bg-neutral-900" />
        {days.map((day) => (
          <div
            key={day}
            className="sticky top-0 z-10 flex items-center justify-center border-b border-neutral-200 bg-white px-1 py-2 text-xs font-semibold text-neutral-700 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
          >
            {day}
          </div>
        ))}
        {hours.map((hour) => (
          <Fragment key={hour}>
            <div className="sticky left-0 z-10 flex items-center justify-end border-r border-neutral-200 bg-white pr-1.5 text-[11px] text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400">
              {formatHourLabel(hour)}
            </div>
            {days.map((day) => {
              const key = cellKey(day, hour);
              const state = stateAt(value, day, hour);
              return (
                <button
                  key={key}
                  type="button"
                  data-cell-key={key}
                  disabled={!editable}
                  title={`${DAY_FULL_NAMES[day]}, ${formatHourRange(hour)}`}
                  onPointerDown={() => handlePointerDown(day, hour)}
                  className={`h-9 touch-none border border-neutral-100 transition-colors dark:border-neutral-800 ${STATE_CLASSES[state].cell} ${
                    editable ? "cursor-pointer" : "cursor-default"
                  }`}
                />
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
