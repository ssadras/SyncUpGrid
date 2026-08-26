import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { toPollDTO, toResponseDTO } from "@/lib/pollShape";
import PollDashboard from "./PollDashboard";

export default async function PollDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) return null; // layout already redirects

  const { id } = await params;
  const poll = await prisma.poll.findUnique({
    where: { id },
    include: { responses: { orderBy: { createdAt: "asc" } }, owner: true },
  });
  // Not found *or* not visible to this user reads the same to a non-owner —
  // don't leak the existence of other people's polls via a 403 vs 404 distinction.
  if (!poll || (poll.ownerId !== session.userId && session.role !== "ADMIN")) {
    notFound();
  }

  return (
    <PollDashboard
      poll={toPollDTO(poll)}
      responses={poll.responses.map(toResponseDTO)}
      isOwner={poll.ownerId === session.userId}
    />
  );
}
