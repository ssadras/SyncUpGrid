import { notFound } from "next/navigation";
import { getValidSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toUserDTO } from "@/lib/pollShape";
import UserManagement from "./UserManagement";

export default async function UsersPage() {
  const valid = await getValidSession();
  if (!valid || valid.session.role !== "ADMIN") notFound();

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { polls: true } } },
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
          Registered users
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Registered users can create and manage their own polls. Deleting a user also deletes the
          polls they own.
        </p>
      </div>
      <UserManagement initialUsers={users.map(toUserDTO)} currentUserId={valid.session.userId} />
    </div>
  );
}
