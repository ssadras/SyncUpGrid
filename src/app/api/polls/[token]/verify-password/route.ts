import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { unlockPoll } from "@/lib/pollAccess";
import { rateLimitOrResponse } from "@/lib/rateLimit";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  // Guards against password-guessing: a handful of tries per 15 min per IP+poll.
  const limited = rateLimitOrResponse(req, "verify-password", 10, 15 * 60 * 1000);
  if (limited) return limited;

  const { token } = await params;
  const poll = await prisma.poll.findUnique({ where: { publicToken: token } });
  if (!poll) return NextResponse.json({ error: "Poll not found" }, { status: 404 });

  if (!poll.passwordHash) {
    // Nothing to verify — treat as already unlocked so callers can proceed uniformly.
    await unlockPoll(poll.id);
    return NextResponse.json({ ok: true });
  }

  const body = await req.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";
  if (!password || !verifyPassword(password, poll.passwordHash)) {
    return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
  }

  await unlockPoll(poll.id);
  return NextResponse.json({ ok: true });
}
