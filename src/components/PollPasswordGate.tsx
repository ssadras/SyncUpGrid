"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MAX_PASSWORD_LENGTH } from "@/lib/limits";

export default function PollPasswordGate({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/polls/${token}/verify-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Incorrect password.");
        setSubmitting(false);
        return;
      }
      // Re-render the server component now that the unlock cookie is set.
      router.refresh();
    } catch {
      setError("Network error — please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900"
    >
      <div>
        <label htmlFor="poll-password" className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
          This poll is password-protected
        </label>
        <input
          id="poll-password"
          type="password"
          autoFocus
          value={password}
          maxLength={MAX_PASSWORD_LENGTH}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Enter password"
          className="w-full max-w-sm rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800"
        />
        {error && <p className="mt-1 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
      <button
        type="submit"
        disabled={submitting || !password}
        className="self-start rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-700 disabled:opacity-50 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
      >
        {submitting ? "Checking…" : "Continue"}
      </button>
    </form>
  );
}
