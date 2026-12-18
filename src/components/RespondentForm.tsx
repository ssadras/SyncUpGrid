"use client";

import { useEffect, useRef, useState } from "react";
import AvailabilityGrid from "./AvailabilityGrid";
import Legend from "./Legend";
import { GridValue } from "@/lib/grid";
import { PollDTO } from "@/lib/pollShape";
import { MAX_RESPONDENT_NAME_LENGTH } from "@/lib/limits";

function storageKey(token: string) {
  return `availability-poll:${token}:name`;
}

export default function RespondentForm({
  poll,
  authDisplayName,
}: {
  poll: PollDTO;
  authDisplayName: string | null;
}) {
  return authDisplayName ? (
    <AuthenticatedRespondentForm poll={poll} displayName={authDisplayName} />
  ) : (
    <GuestRespondentForm poll={poll} />
  );
}

/** Signed-in registered users: identity comes from their account, not a typed field — it can't drift mid-edit. */
function AuthenticatedRespondentForm({ poll, displayName }: { poll: PollDTO; displayName: string }) {
  const [grid, setGrid] = useState<GridValue>({});
  const [loadedNote, setLoadedNote] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "submitting" | "submitted" | "error">("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/polls/${poll.publicToken}/responses`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.response) {
          setGrid(data.response.grid);
          setLoadedNote("Loaded your previous answers — feel free to adjust them.");
        }
      } catch {
        // Non-fatal: they can just fill the grid fresh.
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setSubmitError(null);
    try {
      const res = await fetch(`/api/polls/${poll.publicToken}/responses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grid }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setSubmitError(data.error ?? "Something went wrong submitting your response.");
        setStatus("error");
        return;
      }
      setStatus("submitted");
    } catch {
      setSubmitError("Network error — please try again.");
      setStatus("error");
    }
  }

  if (poll.closed) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-center text-neutral-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400">
        This poll is closed and no longer accepting responses.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          Responding as <span className="font-medium text-neutral-800 dark:text-neutral-200">{displayName}</span>
        </p>
        {loadedNote && <p className="mt-1 text-sm text-sky-600 dark:text-sky-400">{loadedNote}</p>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Legend />
        <button
          type="button"
          onClick={() => setGrid({})}
          className="text-sm font-medium text-neutral-500 underline-offset-2 hover:text-neutral-800 hover:underline dark:text-neutral-400 dark:hover:text-neutral-200"
        >
          Reset grid
        </button>
      </div>

      <AvailabilityGrid config={poll} value={grid} onChange={setGrid} />

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={status === "submitting"}
          className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-700 disabled:opacity-50 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          {status === "submitting" ? "Submitting…" : "Submit availability"}
        </button>
        {status === "submitted" && (
          <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
            ✓ Submitted — thank you! You can come back and adjust it anytime.
          </span>
        )}
        {status === "error" && submitError && (
          <span className="text-sm font-medium text-rose-600 dark:text-rose-400">{submitError}</span>
        )}
      </div>
    </form>
  );
}

/** Anonymous guests: type a name, which locks once chosen (see RespondentForm history for why). */
function GuestRespondentForm({ poll }: { poll: PollDTO }) {
  const [name, setName] = useState("");
  const [grid, setGrid] = useState<GridValue>({});
  const [nameError, setNameError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "submitting" | "submitted" | "error">("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loadedNote, setLoadedNote] = useState<string | null>(null);
  // Once a name is recognized (a returning "remembered" visitor) or chosen
  // (a first-time guest who's entered one), it's fixed — this is what keeps
  // a submission from silently landing under the wrong name mid-edit.
  const [nameLocked, setNameLocked] = useState(false);
  const lastLoadedForName = useRef<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Prefill name (and their previous grid, if any) from this browser's last visit to this poll.
  // A remembered name counts as already-identified, so it's locked immediately.
  useEffect(() => {
    // localStorage is only available client-side; reading it after mount
    // (rather than during render) avoids an SSR/CSR hydration mismatch.
    const saved = window.localStorage.getItem(storageKey(poll.publicToken));
    if (saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setName(saved);
      setNameLocked(true);
      loadExisting(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadExisting(forName: string) {
    const trimmed = forName.trim();
    if (!trimmed || lastLoadedForName.current === trimmed) return;
    lastLoadedForName.current = trimmed;
    try {
      const res = await fetch(
        `/api/polls/${poll.publicToken}/responses?name=${encodeURIComponent(trimmed)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data.response) {
        setGrid(data.response.grid);
        setLoadedNote("Loaded your previous answers — feel free to adjust them.");
      }
    } catch {
      // Non-fatal: they can just fill the grid fresh.
    }
  }

  function handleNameBlur() {
    const trimmed = name.trim();
    if (!trimmed) return;
    setNameError(null);
    setNameLocked(true);
    window.localStorage.setItem(storageKey(poll.publicToken), trimmed);
    loadExisting(trimmed);
  }

  function handleChangeName() {
    setNameLocked(false);
    setNameError(null);
    setLoadedNote(null);
    lastLoadedForName.current = null;
    // Focus needs a tick — the input is still disabled until this render commits.
    setTimeout(() => nameInputRef.current?.focus(), 0);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("Enter your name first.");
      return;
    }
    setNameError(null);
    setNameLocked(true);
    setStatus("submitting");
    setSubmitError(null);
    try {
      const res = await fetch(`/api/polls/${poll.publicToken}/responses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, grid }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setSubmitError(data.error ?? "Something went wrong submitting your response.");
        setStatus("error");
        return;
      }
      window.localStorage.setItem(storageKey(poll.publicToken), trimmed);
      setStatus("submitted");
    } catch {
      setSubmitError("Network error — please try again.");
      setStatus("error");
    }
  }

  if (poll.closed) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-center text-neutral-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400">
        This poll is closed and no longer accepting responses.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div>
        <div className="mb-1.5 flex items-center gap-2">
          <label htmlFor="name" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300">
            Your name
          </label>
          {nameLocked && (
            <button
              type="button"
              onClick={handleChangeName}
              className="text-xs font-medium text-neutral-400 underline-offset-2 hover:text-neutral-700 hover:underline dark:text-neutral-500 dark:hover:text-neutral-300"
            >
              Not you? Change name
            </button>
          )}
        </div>
        <input
          id="name"
          ref={nameInputRef}
          type="text"
          value={name}
          maxLength={MAX_RESPONDENT_NAME_LENGTH}
          disabled={nameLocked}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError) setNameError(null);
          }}
          onBlur={handleNameBlur}
          placeholder="e.g. Alice Chen"
          className="w-full max-w-sm rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-500 dark:border-neutral-600 dark:bg-neutral-800 dark:disabled:bg-neutral-800/50 dark:disabled:text-neutral-400"
        />
        {nameError && <p className="mt-1 text-sm text-rose-600 dark:text-rose-400">{nameError}</p>}
        {loadedNote && !nameError && (
          <p className="mt-1 text-sm text-sky-600 dark:text-sky-400">{loadedNote}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Legend />
        <button
          type="button"
          onClick={() => setGrid({})}
          className="text-sm font-medium text-neutral-500 underline-offset-2 hover:text-neutral-800 hover:underline dark:text-neutral-400 dark:hover:text-neutral-200"
        >
          Reset grid
        </button>
      </div>

      <AvailabilityGrid config={poll} value={grid} onChange={setGrid} />

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={status === "submitting"}
          className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-700 disabled:opacity-50 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          {status === "submitting" ? "Submitting…" : "Submit availability"}
        </button>
        {status === "submitted" && (
          <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
            ✓ Submitted — thank you! You can come back and adjust it anytime.
          </span>
        )}
        {status === "error" && submitError && (
          <span className="text-sm font-medium text-rose-600 dark:text-rose-400">{submitError}</span>
        )}
      </div>
    </form>
  );
}
