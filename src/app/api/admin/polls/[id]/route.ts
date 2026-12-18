import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, requirePollAccess } from "@/lib/auth";
import { toPollDTO, toResponseDTO } from "@/lib/pollShape";
import { hashPassword } from "@/lib/password";
import { readJsonBody } from "@/lib/http";
import { MAX_PASSWORD_LENGTH, MAX_TITLE_LENGTH } from "@/lib/limits";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const access = await requirePollAccess(id, auth);
  if (access instanceof NextResponse) return access;

  const responses = await prisma.response.findMany({
    where: { pollId: id },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    poll: toPollDTO(access),
    responses: responses.map(toResponseDTO),
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const access = await requirePollAccess(id, auth);
  if (access instanceof NextResponse) return access;

  const body = await readJsonBody(req);

  const data: {
    title?: string;
    closed?: boolean;
    expectedCount?: number | null;
    passwordHash?: string | null;
  } = {};

  if (typeof body?.title === "string") {
    const title = body.title.trim();
    if (!title) return NextResponse.json({ error: "Title cannot be empty." }, { status: 400 });
    if (title.length > MAX_TITLE_LENGTH) {
      return NextResponse.json({ error: `Title must be at most ${MAX_TITLE_LENGTH} characters.` }, { status: 400 });
    }
    data.title = title;
  }
  if (typeof body?.closed === "boolean") {
    data.closed = body.closed;
  }
  if ("expectedCount" in (body ?? {})) {
    if (body.expectedCount === null || body.expectedCount === "") {
      data.expectedCount = null;
    } else {
      const n = Number(body.expectedCount);
      if (!Number.isInteger(n) || n < 0) {
        return NextResponse.json({ error: "Expected count must be a non-negative whole number." }, { status: 400 });
      }
      data.expectedCount = n;
    }
  }
  if ("password" in (body ?? {})) {
    const password = typeof body.password === "string" ? body.password.trim() : "";
    if (!password) {
      data.passwordHash = null; // clear password protection
    } else if (password.length > MAX_PASSWORD_LENGTH) {
      return NextResponse.json({ error: `Password must be at most ${MAX_PASSWORD_LENGTH} characters.` }, { status: 400 });
    } else if (password.length < 4) {
      return NextResponse.json({ error: "Password must be at least 4 characters." }, { status: 400 });
    } else {
      data.passwordHash = hashPassword(password);
    }
  }

  const poll = await prisma.poll.update({ where: { id }, data });
  return NextResponse.json({ poll: toPollDTO(poll) });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const access = await requirePollAccess(id, auth);
  if (access instanceof NextResponse) return access;

  await prisma.poll.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
