import { redirect } from "next/navigation";
import Link from "next/link";
import { getValidSession } from "@/lib/auth";
import LogoutButton from "./LogoutButton";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const valid = await getValidSession();
  if (!valid) {
    redirect("/login");
  }
  const { session, user } = valid;

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950">
      <header className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-5">
            <Link href="/dashboard" className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              SyncUpGrid
            </Link>
            {session.role === "ADMIN" && (
              <Link
                href="/dashboard/users"
                className="text-sm font-medium text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200"
              >
                Users
              </Link>
            )}
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-neutral-500 dark:text-neutral-400">
              {user.displayName}
              {session.role === "ADMIN" && (
                <span className="ml-1.5 rounded-full bg-neutral-200 px-1.5 py-0.5 text-[11px] font-medium text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300">
                  Admin
                </span>
              )}
            </span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>
    </div>
  );
}
