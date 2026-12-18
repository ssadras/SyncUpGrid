import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { toPollDTO } from "@/lib/pollShape";
import { isPollUnlocked } from "@/lib/pollAccess";
import { getSession } from "@/lib/session";
import RespondentForm from "@/components/RespondentForm";
import PollPasswordGate from "@/components/PollPasswordGate";

export default async function PublicPollPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const poll = await prisma.poll.findUnique({ where: { publicToken: token } });
  if (!poll) notFound();

  const session = await getSession();
  const authUser = session ? await prisma.user.findUnique({ where: { id: session.userId } }) : null;
  const isOwnerOrAdmin = !!authUser && (authUser.id === poll.ownerId || authUser.role === "ADMIN");

  const dto = toPollDTO(poll);
  const locked = dto.hasPassword && !isOwnerOrAdmin && !(await isPollUnlocked(poll.id, poll.passwordHash));

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 py-10 sm:py-14">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 sm:text-3xl">
          {dto.title}
        </h1>
        {!locked && (
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Click a cell to cycle through availability, or click-and-drag (or swipe on mobile) to paint a
            whole range at once.
          </p>
        )}
      </header>
      {locked ? (
        <PollPasswordGate token={token} />
      ) : (
        <RespondentForm poll={dto} authDisplayName={authUser?.displayName ?? null} />
      )}
    </main>
  );
}
