import Link from "next/link";
import { getValidSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toPollDTO } from "@/lib/pollShape";
import PollListRow from "@/components/PollListRow";

export default async function DashboardPage() {
  const valid = await getValidSession();
  if (!valid) return null; // layout already redirects; satisfies TS
  const { session } = valid;

  const [myPolls, participatedPolls, allPolls] = await Promise.all([
    prisma.poll.findMany({
      where: { ownerId: session.userId },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { responses: true } } },
    }),
    prisma.poll.findMany({
      where: {
        ownerId: { not: session.userId },
        responses: { some: { respondentUserId: session.userId } },
      },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { responses: true } }, owner: true },
    }),
    session.role === "ADMIN"
      ? prisma.poll.findMany({
          where: { ownerId: { not: session.userId } },
          orderBy: { createdAt: "desc" },
          include: { _count: { select: { responses: true } }, owner: true },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="flex flex-col gap-10">
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">My polls</h1>
          <Link
            href="/dashboard/polls/new"
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-neutral-700 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            + New poll
          </Link>
        </div>
        {myPolls.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400">
            No polls yet. Create your first one to get a shareable link.
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {myPolls.map((p) => (
              <PollListRow
                key={p.id}
                poll={toPollDTO(p)}
                href={`/dashboard/polls/${p.id}`}
                responseCount={p._count.responses}
              />
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="mb-4 text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
          Polls you&apos;ve participated in
        </h2>
        {participatedPolls.length === 0 ? (
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Polls you respond to (that someone else created) will show up here.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {participatedPolls.map((p) => (
              <PollListRow
                key={p.id}
                poll={toPollDTO(p)}
                href={`/poll/${p.publicToken}`}
                responseCount={p._count.responses}
                ownerLabel={`by ${p.owner.displayName}`}
              />
            ))}
          </ul>
        )}
      </div>

      {session.role === "ADMIN" && (
        <div>
          <h2 className="mb-4 text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            All polls
          </h2>
          {allPolls.length === 0 ? (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">No other polls in the system yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {allPolls.map((p) => (
                <PollListRow
                  key={p.id}
                  poll={toPollDTO(p)}
                  href={`/dashboard/polls/${p.id}`}
                  responseCount={p._count.responses}
                  ownerLabel={`by ${p.owner.displayName}`}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
