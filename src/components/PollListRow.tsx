import Link from "next/link";
import { PollDTO } from "@/lib/pollShape";

export default function PollListRow({
  poll,
  href,
  responseCount,
  ownerLabel,
}: {
  poll: PollDTO;
  href: string;
  responseCount: number;
  ownerLabel?: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-5 py-4 transition-colors hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800/60"
      >
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-neutral-900 dark:text-neutral-100">{poll.title}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                poll.closed
                  ? "bg-neutral-200 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300"
                  : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
              }`}
            >
              {poll.closed ? "Closed" : "Open"}
            </span>
            {poll.hasPassword && (
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                Password
              </span>
            )}
            {poll.mode === "DATES" && (
              <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700 dark:bg-violet-900/50 dark:text-violet-300">
                Specific dates
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-neutral-500 dark:text-neutral-400">
            {ownerLabel ? `${ownerLabel} · ` : ""}
            {responseCount} response{responseCount === 1 ? "" : "s"}
            {poll.expectedCount != null ? ` of ~${poll.expectedCount} expected` : ""}
          </p>
        </div>
        <span className="text-sm text-neutral-400">→</span>
      </Link>
    </li>
  );
}
