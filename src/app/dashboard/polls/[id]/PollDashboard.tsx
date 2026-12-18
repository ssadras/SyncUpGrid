"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ShareLink from "./ShareLink";
import ResponseModal from "./ResponseModal";
import Timestamp from "@/components/Timestamp";
import { describeSchedule } from "@/lib/grid";
import { PollDTO, ResponseDTO } from "@/lib/pollShape";
import { MAX_PASSWORD_LENGTH } from "@/lib/limits";

export default function PollDashboard({
  poll: initialPoll,
  responses: initialResponses,
  isOwner,
}: {
  poll: PollDTO;
  responses: ResponseDTO[];
  isOwner: boolean;
}) {
  const router = useRouter();
  const [poll, setPoll] = useState(initialPoll);
  const [responses, setResponses] = useState(initialResponses);
  const [activeResponseId, setActiveResponseId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [expectedInput, setExpectedInput] = useState(poll.expectedCount?.toString() ?? "");
  const [editingExpected, setEditingExpected] = useState(false);
  const [editingPassword, setEditingPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const activeResponse = responses.find((r) => r.id === activeResponseId) ?? null;

  async function toggleClosed() {
    setBusy(true);
    const res = await fetch(`/api/admin/polls/${poll.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ closed: !poll.closed }),
    });
    setBusy(false);
    if (res.ok) {
      const data = await res.json();
      setPoll(data.poll);
    }
  }

  async function saveExpected() {
    const res = await fetch(`/api/admin/polls/${poll.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expectedCount: expectedInput === "" ? null : Number(expectedInput) }),
    });
    if (res.ok) {
      const data = await res.json();
      setPoll(data.poll);
      setEditingExpected(false);
    }
  }

  async function savePassword() {
    if (passwordInput && passwordInput.length < 4) {
      setPasswordError("Password must be at least 4 characters.");
      return;
    }
    const res = await fetch(`/api/admin/polls/${poll.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: passwordInput }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPasswordError(data.error ?? "Could not update password.");
      return;
    }
    setPoll(data.poll);
    setPasswordInput("");
    setPasswordError(null);
    setEditingPassword(false);
  }

  async function removePassword() {
    if (!confirm("Remove the password? Anyone with the link will be able to respond without one.")) return;
    const res = await fetch(`/api/admin/polls/${poll.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "" }),
    });
    if (res.ok) {
      const data = await res.json();
      setPoll(data.poll);
    }
  }

  async function handleDeletePoll() {
    if (!confirm(`Delete "${poll.title}" and all its responses? This can't be undone.`)) return;
    setBusy(true);
    const res = await fetch(`/api/admin/polls/${poll.id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/dashboard");
    } else {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <Link href="/dashboard" className="text-sm text-neutral-500 hover:underline dark:text-neutral-400">
          ← Dashboard
        </Link>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
                {poll.title}
              </h1>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  poll.closed
                    ? "bg-neutral-200 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
                }`}
              >
                {poll.closed ? "Closed" : "Open"}
              </span>
              {!isOwner && (
                <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-xs font-medium text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300">
                  Owned by {poll.ownerDisplayName}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {describeSchedule(poll)}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={toggleClosed}
              disabled={busy}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              {poll.closed ? "Reopen poll" : "Close poll"}
            </button>
            <button
              onClick={handleDeletePoll}
              disabled={busy}
              className="rounded-lg border border-rose-300 px-3 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              Delete poll
            </button>
          </div>
        </div>

        <div className="mt-5">
          <span className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
            Shareable link
          </span>
          <ShareLink token={poll.publicToken} />
        </div>

        <div className="mt-5">
          <span className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
            Password protection
          </span>
          {editingPassword ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={passwordInput}
                maxLength={MAX_PASSWORD_LENGTH}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="New password"
                className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
              />
              <button
                onClick={savePassword}
                className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white dark:bg-white dark:text-neutral-900"
              >
                Save
              </button>
              <button
                onClick={() => {
                  setEditingPassword(false);
                  setPasswordInput("");
                  setPasswordError(null);
                }}
                className="text-sm text-neutral-500 dark:text-neutral-400"
              >
                Cancel
              </button>
              {passwordError && <p className="w-full text-sm text-rose-600 dark:text-rose-400">{passwordError}</p>}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  poll.hasPassword
                    ? "bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300"
                    : "bg-neutral-200 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300"
                }`}
              >
                {poll.hasPassword ? "Password set" : "No password"}
              </span>
              <button
                onClick={() => setEditingPassword(true)}
                className="text-sm font-medium text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200"
              >
                {poll.hasPassword ? "Change password" : "Set password"}
              </button>
              {poll.hasPassword && (
                <button
                  onClick={removePassword}
                  className="text-sm font-medium text-rose-600 hover:underline dark:text-rose-400"
                >
                  Remove
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
        <div>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">Responses</p>
          <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
            {responses.length}
            {poll.expectedCount != null && (
              <span className="text-base font-normal text-neutral-400"> of ~{poll.expectedCount} expected</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {editingExpected ? (
            <>
              <input
                type="number"
                min={0}
                value={expectedInput}
                onChange={(e) => setExpectedInput(e.target.value)}
                placeholder="e.g. 20"
                className="w-24 rounded-lg border border-neutral-300 px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
              />
              <button
                onClick={saveExpected}
                className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white dark:bg-white dark:text-neutral-900"
              >
                Save
              </button>
              <button
                onClick={() => setEditingExpected(false)}
                className="text-sm text-neutral-500 dark:text-neutral-400"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setEditingExpected(true)}
              className="text-sm font-medium text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200"
            >
              Set expected count
            </button>
          )}
          <a
            href={`/api/admin/polls/${poll.id}/export`}
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            Export CSV
          </a>
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        {responses.length === 0 ? (
          <p className="p-6 text-center text-neutral-500 dark:text-neutral-400">No responses yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
                <th className="px-6 py-3 font-medium">Name</th>
                <th className="px-6 py-3 font-medium">Submitted</th>
                <th className="px-6 py-3 font-medium">Last updated</th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody>
              {responses.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-neutral-100 last:border-0 dark:border-neutral-800/60"
                >
                  <td className="px-6 py-3 font-medium text-neutral-900 dark:text-neutral-100">
                    {r.name}
                    {r.respondentUserId && (
                      <span className="ml-1.5 text-xs font-normal text-neutral-400">(registered)</span>
                    )}
                  </td>
                  <td className="px-6 py-3 text-neutral-500 dark:text-neutral-400">
                    <Timestamp iso={r.createdAt} />
                  </td>
                  <td className="px-6 py-3 text-neutral-500 dark:text-neutral-400">
                    <Timestamp iso={r.updatedAt} />
                  </td>
                  <td className="px-6 py-3 text-right">
                    <button
                      onClick={() => setActiveResponseId(r.id)}
                      className="text-sm font-medium text-neutral-600 hover:underline dark:text-neutral-300"
                    >
                      View / edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {activeResponse && (
        <ResponseModal
          pollId={poll.id}
          gridConfig={poll}
          response={activeResponse}
          onClose={() => setActiveResponseId(null)}
          onSaved={(updated) => {
            setResponses((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          }}
          onDeleted={(id) => {
            setResponses((prev) => prev.filter((r) => r.id !== id));
            setActiveResponseId(null);
          }}
        />
      )}
    </div>
  );
}
