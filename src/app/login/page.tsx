import { redirect } from "next/navigation";
import { getValidSession } from "@/lib/auth";
import LoginForm from "./LoginForm";

export default async function LoginPage() {
  const valid = await getValidSession();
  if (valid) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <h1 className="mb-1 text-xl font-semibold text-neutral-900 dark:text-neutral-100">Sign in</h1>
        <p className="mb-6 text-sm text-neutral-500 dark:text-neutral-400">
          Sign in to create and manage availability polls.
        </p>
        <LoginForm />
      </div>
    </main>
  );
}
