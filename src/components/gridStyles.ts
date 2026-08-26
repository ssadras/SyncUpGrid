import { GridState } from "@/lib/grid";

// Shared between AvailabilityGrid and Legend so the two never drift apart.
// Kept deliberately the most saturated colors on the page (Section 6).
export const STATE_CLASSES: Record<GridState, { cell: string; swatch: string }> = {
  fully_available: {
    cell: "bg-emerald-400 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400",
    swatch: "bg-emerald-400 dark:bg-emerald-500",
  },
  not_preferable: {
    cell: "bg-amber-300 hover:bg-amber-400 dark:bg-amber-400 dark:hover:bg-amber-300",
    swatch: "bg-amber-300 dark:bg-amber-400",
  },
  not_available: {
    cell: "bg-white hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-700",
    swatch: "bg-white border border-neutral-300 dark:bg-neutral-800 dark:border-neutral-600",
  },
};
