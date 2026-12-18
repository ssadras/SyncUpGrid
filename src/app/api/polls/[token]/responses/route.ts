import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toPollDTO, toResponseDTO } from "@/lib/pollShape";
import { sanitizeGrid } from "@/lib/grid";
import { isPollUnlocked } from "@/lib/pollAccess";
import { rateLimitOrResponse } from "@/lib/rateLimit";
import { getValidSession } from "@/lib/auth";
import type { Poll } from "@prisma/client";
import { readJsonBody } from "@/lib/http";
import { MAX_RESPONDENT_NAME_LENGTH } from "@/lib/limits";

async function findPollByToken(token: string) {
  return prisma.poll.findUnique({ where: { publicToken: token } });
}

/**
 * Poll-password enforcement, mirrored server-side so the API can't be hit
 * directly to bypass the UI gate. The poll's own owner (and any admin) can
 * always get in without it — no reason to lock yourself out of your own poll.
 */
async function checkPollUnlocked(poll: Poll, session: { userId: string; role: string } | null) {
  if (!poll.passwordHash) return true;
  if (session && (session.userId === poll.ownerId || session.role === "ADMIN")) return true;
  return isPollUnlocked(poll.id, poll.passwordHash);
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const limited = rateLimitOrResponse(req, "responses-get", 60, 5 * 60 * 1000);
  if (limited) return limited;

  const { token } = await params;
  const poll = await findPollByToken(token);
  if (!poll) return NextResponse.json({ error: "Poll not found" }, { status: 404 });

  const session = (await getValidSession())?.session ?? null;
  if (!(await checkPollUnlocked(poll, session))) {
    return NextResponse.json({ error: "This poll is password-protected." }, { status: 403 });
  }

  // A logged-in respondent's identity is looked up by account, not by a
  // client-supplied name — that's what keeps their name "fixed" while signed in.
  if (session) {
    const existing = await prisma.response.findUnique({
      where: { pollId_respondentUserId: { pollId: poll.id, respondentUserId: session.userId } },
    });
    return NextResponse.json({ response: existing ? toResponseDTO(existing) : null });
  }

  const name = req.nextUrl.searchParams.get("name")?.trim();
  if (!name) {
    return NextResponse.json({ error: "name query param is required" }, { status: 400 });
  }
  const existing = await prisma.response.findUnique({
    where: { pollId_name: { pollId: poll.id, name } },
  });
  // Account-owned responses are only reachable via their owner's session, never by guessing a name.
  return NextResponse.json({ response: existing && !existing.respondentUserId ? toResponseDTO(existing) : null });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const limited = rateLimitOrResponse(req, "responses-post", 30, 5 * 60 * 1000);
  if (limited) return limited;

  const { token } = await params;
  const poll = await findPollByToken(token);
  if (!poll) return NextResponse.json({ error: "Poll not found" }, { status: 404 });
  if (poll.closed) {
    return NextResponse.json({ error: "This poll is closed and no longer accepting responses." }, { status: 403 });
  }

  const session = (await getValidSession())?.session ?? null;
  if (!(await checkPollUnlocked(poll, session))) {
    return NextResponse.json({ error: "This poll is password-protected." }, { status: 403 });
  }

  const body = await readJsonBody(req);
  if (!body?.grid || typeof body.grid !== "object") {
    return NextResponse.json({ error: "Grid data is missing." }, { status: 400 });
  }
  // Drop anything that isn't a real cell of this poll with a valid state.
  const grid = sanitizeGrid(toPollDTO(poll), body.grid);
  if (!grid) {
    return NextResponse.json({ error: "Grid data is missing." }, { status: 400 });
  }

  if (session) {
    // Signed in: name comes from the account, never from the client — this
    // is what makes a registered user's name "fixed" rather than editable.
    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) return NextResponse.json({ error: "Your account no longer exists." }, { status: 401 });

    try {
      const saved = await prisma.response.upsert({
        where: { pollId_respondentUserId: { pollId: poll.id, respondentUserId: session.userId } },
        create: {
          pollId: poll.id,
          name: user.displayName,
          grid: JSON.stringify(grid),
          respondentUserId: session.userId,
        },
        update: { grid: JSON.stringify(grid), name: user.displayName },
      });
      return NextResponse.json({ response: toResponseDTO(saved) });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === "P2002") {
        // A guest already submitted under the exact same name text.
        return NextResponse.json(
          {
            error:
              "A response already exists under your display name for this poll (submitted as a guest). " +
              "Ask the poll owner to remove it before submitting under your account.",
          },
          { status: 409 }
        );
      }
      throw err;
    }
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name) {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }
  if (name.length > MAX_RESPONDENT_NAME_LENGTH) {
    return NextResponse.json({ error: `Name must be at most ${MAX_RESPONDENT_NAME_LENGTH} characters.` }, { status: 400 });
  }

  // A guest must not overwrite a registered user's response by typing their name.
  const taken = await prisma.response.findUnique({ where: { pollId_name: { pollId: poll.id, name } } });
  if (taken?.respondentUserId) {
    return NextResponse.json(
      { error: "That name belongs to a registered user's response — choose a different name." },
      { status: 409 }
    );
  }

  const saved = await prisma.response.upsert({
    where: { pollId_name: { pollId: poll.id, name } },
    create: { pollId: poll.id, name, grid: JSON.stringify(grid) },
    update: { grid: JSON.stringify(grid) },
  });

  return NextResponse.json({ response: toResponseDTO(saved) });
}
