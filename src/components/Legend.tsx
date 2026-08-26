import { STATE_CLASSES } from "./gridStyles";

const ITEMS: { state: keyof typeof STATE_CLASSES; label: string }[] = [
  { state: "fully_available", label: "Fully available" },
  { state: "not_preferable", label: "Not preferable" },
  { state: "not_available", label: "Not available" },
];

export default function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-neutral-600 dark:text-neutral-400">
      {ITEMS.map((item) => (
        <div key={item.state} className="flex items-center gap-2">
          <span
            className={`h-4 w-4 rounded ${STATE_CLASSES[item.state].swatch}`}
            aria-hidden
          />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}
