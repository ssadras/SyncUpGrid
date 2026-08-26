"use client";

import { useState } from "react";
import AvailabilityGrid from "@/components/AvailabilityGrid";
import Legend from "@/components/Legend";
import { GridConfig, GridValue } from "@/lib/grid";
import { ResponseDTO } from "@/lib/pollShape";

interface ResponseModalProps {
  pollId: string;
  gridConfig: GridConfig;
  response: ResponseDTO;
  onClose: () => void;
  onSaved: (updated: ResponseDTO) => void;
  onDeleted: (id: string) => void;
}

export default function ResponseModal({
  pollId,
  gridConfig,
  response,
  onClose,
  onSaved,
  onDeleted,
}: ResponseModalProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(response.name);
  const [grid, setGrid] = useState<GridValue>(response.grid);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSave() {
    if (!name.trim()) {
      setError("Name cannot be empty.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/admin/polls/${pollId}/responses/${response.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), grid }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not save changes.");
      return;
    }
    onSaved(data.response);
    setEditing(false);
  }

  async function handleDelete() {
    if (!confirm(`Delete ${response.name}'s response? This can't be undone.`)) return;
    setBusy(true);
    const res = await fetch(`/api/admin/polls/${pollId}/responses/${response.id}`, {
      method: "DELETE",
    });
    setBusy(false);
    if (res.ok) {
      onDeleted(response.id);
    } else {
      setError("Could not delete response.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col gap-4 overflow-y-auto rounded-2xl bg-white p-6 dark:bg-neutral-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          {editing ? (
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full max-w-sm rounded-lg border border-neutral-300 px-3 py-1.5 text-lg font-semibold outline-none focus:border-neutral-500 dark:border-neutral-600 dark:bg-neutral-800"
            />
          ) : (
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">{response.name}</h2>
          )}
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <Legend />

        <AvailabilityGrid
          config={gridConfig}
          value={grid}
          onChange={editing ? setGrid : undefined}
          readOnly={!editing}
        />

        {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            onClick={handleDelete}
            disabled={busy}
            className="text-sm font-medium text-rose-600 hover:underline disabled:opacity-50 dark:text-rose-400"
          >
            Delete response
          </button>
          <div className="flex gap-2">
            {editing ? (
              <>
                <button
                  onClick={() => {
                    setEditing(false);
                    setName(response.name);
                    setGrid(response.grid);
                    setError(null);
                  }}
                  disabled={busy}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={busy}
                  className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-50 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
                >
                  Save changes
                </button>
              </>
            ) : (
              <button
                onClick={() => setEditing(true)}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                Edit
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
