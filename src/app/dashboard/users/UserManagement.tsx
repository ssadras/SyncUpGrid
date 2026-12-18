"use client";

import { useState } from "react";
import Timestamp from "@/components/Timestamp";
import { UserDTO } from "@/lib/pollShape";
import { MAX_DISPLAY_NAME_LENGTH, MAX_PASSWORD_LENGTH, MAX_USERNAME_LENGTH } from "@/lib/limits";

export default function UserManagement({
  initialUsers,
  currentUserId,
}: {
  initialUsers: UserDTO[];
  currentUserId: string;
}) {
  const [users, setUsers] = useState(initialUsers);

  // Create-user form state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"USER" | "ADMIN">("USER");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Per-row password-reset state
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);

  const [rowError, setRowError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    if (!username.trim() || !password || !displayName.trim()) {
      setCreateError("Fill in username, password, and display name.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password, displayName: displayName.trim(), role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error ?? "Could not create user.");
        setCreating(false);
        return;
      }
      setUsers((prev) => [...prev, { ...data.user, pollCount: 0 }]);
      setUsername("");
      setPassword("");
      setDisplayName("");
      setRole("USER");
    } catch {
      setCreateError("Network error — please try again.");
    } finally {
      setCreating(false);
    }
  }

  async function toggleRole(user: UserDTO) {
    setRowError(null);
    const nextRole = user.role === "ADMIN" ? "USER" : "ADMIN";
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setRowError(data.error ?? "Could not update role.");
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, role: data.user.role } : u)));
  }

  async function saveReset(userId: string) {
    if (resetPassword.length < 8) {
      setResetError("Password must be at least 8 characters.");
      return;
    }
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: resetPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setResetError(data.error ?? "Could not reset password.");
      return;
    }
    setResettingId(null);
    setResetPassword("");
    setResetError(null);
  }

  async function handleDelete(user: UserDTO) {
    if (
      !confirm(
        `Delete "${user.displayName}" (${user.username})? This also deletes ${user.pollCount ?? 0} poll(s) they own. This can't be undone.`
      )
    )
      return;
    setRowError(null);
    const res = await fetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
    if (res.ok) {
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
    } else {
      const data = await res.json().catch(() => ({}));
      setRowError(data.error ?? "Could not delete user.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form
        onSubmit={handleCreate}
        className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900"
      >
        <h2 className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">New registered user</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new-username" className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Username
            </label>
            <input
              id="new-username"
              value={username}
              maxLength={MAX_USERNAME_LENGTH}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. jsmith"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label htmlFor="new-display" className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Display name
            </label>
            <input
              id="new-display"
              value={displayName}
              maxLength={MAX_DISPLAY_NAME_LENGTH}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Jamie Smith"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label htmlFor="new-password" className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Initial password
            </label>
            <input
              id="new-password"
              value={password}
              maxLength={MAX_PASSWORD_LENGTH}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Share this with them directly"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800"
            />
          </div>
          <div>
            <label htmlFor="new-role" className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Role
            </label>
            <select
              id="new-role"
              value={role}
              onChange={(e) => setRole(e.target.value as "USER" | "ADMIN")}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800"
            >
              <option value="USER">Registered user</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
        </div>
        {createError && <p className="text-sm text-rose-600 dark:text-rose-400">{createError}</p>}
        <button
          type="submit"
          disabled={creating}
          className="self-start rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-700 disabled:opacity-50 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          {creating ? "Creating…" : "Create user"}
        </button>
      </form>

      {rowError && <p className="text-sm text-rose-600 dark:text-rose-400">{rowError}</p>}

      <div className="rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
              <th className="px-6 py-3 font-medium">Name</th>
              <th className="px-6 py-3 font-medium">Role</th>
              <th className="px-6 py-3 font-medium">Polls</th>
              <th className="px-6 py-3 font-medium">Joined</th>
              <th className="px-6 py-3" />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-neutral-100 last:border-0 dark:border-neutral-800/60">
                <td className="px-6 py-3">
                  <div className="font-medium text-neutral-900 dark:text-neutral-100">{u.displayName}</div>
                  <div className="text-xs text-neutral-400">@{u.username}</div>
                </td>
                <td className="px-6 py-3">
                  <button
                    onClick={() => toggleRole(u)}
                    disabled={u.id === currentUserId}
                    className={`rounded-full px-2 py-0.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                      u.role === "ADMIN"
                        ? "bg-neutral-200 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300"
                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
                    }`}
                    title={u.id === currentUserId ? "You can't change your own role" : "Click to toggle role"}
                  >
                    {u.role === "ADMIN" ? "Admin" : "User"}
                  </button>
                </td>
                <td className="px-6 py-3 text-neutral-500 dark:text-neutral-400">{u.pollCount ?? 0}</td>
                <td className="px-6 py-3 text-neutral-500 dark:text-neutral-400">
                  <Timestamp iso={u.createdAt} />
                </td>
                <td className="px-6 py-3">
                  {resettingId === u.id ? (
                    <div className="flex items-center justify-end gap-2">
                      <input
                        type="text"
                        value={resetPassword}
                        maxLength={MAX_PASSWORD_LENGTH}
                        onChange={(e) => setResetPassword(e.target.value)}
                        placeholder="New password"
                        className="w-36 rounded-lg border border-neutral-300 px-2 py-1 text-sm dark:border-neutral-600 dark:bg-neutral-800"
                      />
                      <button
                        onClick={() => saveReset(u.id)}
                        className="rounded-lg bg-neutral-900 px-3 py-1 text-sm font-medium text-white dark:bg-white dark:text-neutral-900"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => {
                          setResettingId(null);
                          setResetPassword("");
                          setResetError(null);
                        }}
                        className="text-sm text-neutral-500 dark:text-neutral-400"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-4">
                      <button
                        onClick={() => setResettingId(u.id)}
                        className="text-sm font-medium text-neutral-600 hover:underline dark:text-neutral-300"
                      >
                        Reset password
                      </button>
                      <button
                        onClick={() => handleDelete(u)}
                        disabled={u.id === currentUserId}
                        className="text-sm font-medium text-rose-600 hover:underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-rose-400"
                        title={u.id === currentUserId ? "You can't delete your own account" : undefined}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                  {resettingId === u.id && resetError && (
                    <p className="mt-1 text-right text-xs text-rose-600 dark:text-rose-400">{resetError}</p>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
