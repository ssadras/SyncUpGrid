import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { unlockPoll } from "@/lib/pollAccess";
import { checkRateLimit, rateLimitOrResponse, tooManyRequestsResponse } from "@/lib/rateLimit";
import { readJsonBody } from "@/lib/http";
import { MAX_PASSWORD_LENGTH } from "@/lib/limits";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  // Guards against password-guessing: a handful of tries per 15 min per IP+poll,
  // plus a per-poll ceiling across all IPs, since the IP can be forged.
  const limited =
    rateLimitOrResponse(req, `verify-password:${token}`, 10, 15 * 60 * 1000) ??
    tooManyRequestsResponse(checkRateLimit(`verify-password-poll:${token}`, 50, 15 * 60 * 1000));
  if (limited) return limited;

  const poll = await prisma.poll.findUnique({ where: { publicToken: token } });
  if (!poll) return NextResponse.json({ error: "Poll not found" }, { status: 404 });

  if (!poll.passwordHash) {
    // Nothing to verify — treat as already unlocked so callers can proceed uniformly.
    await unlockPoll(poll.id, poll.passwordHash);
    return NextResponse.json({ ok: true });
  }

  const body = await readJsonBody(req);
  const password = typeof body?.password === "string" ? body.password : "";
  if (password.length > MAX_PASSWORD_LENGTH) {
    return NextResponse.json({ error: `Password must be at most ${MAX_PASSWORD_LENGTH} characters.` }, { status: 400 });
  }
  if (!password || !verifyPassword(password, poll.passwordHash)) {
    return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
  }

  await unlockPoll(poll.id, poll.passwordHash);
  return NextResponse.json({ ok: true });
}
