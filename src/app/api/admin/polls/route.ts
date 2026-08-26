import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { generatePublicToken, toPollDTO } from "@/lib/pollShape";
import { ALL_DAYS } from "@/lib/grid";
import { hashPassword } from "@/lib/password";

export async function GET() {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  // Any authenticated user can create polls; admins additionally see everyone's.
  const polls = await prisma.poll.findMany({
    where: auth.role === "ADMIN" ? undefined : { ownerId: auth.userId },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { responses: true } } },
  });

  return NextResponse.json({
    polls: polls.map((p) => ({ ...toPollDTO(p), responseCount: p._count.responses })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => null);

  const title = typeof body?.title === "string" ? body.title.trim() : "";
  if (!title) {
    return NextResponse.json({ error: "Title is required." }, { status: 400 });
  }

  const rawDays = Array.isArray(body?.days) ? body.days : [];
  const days = ALL_DAYS.filter((d) => rawDays.includes(d));
  const finalDays = days.length > 0 ? days : [...ALL_DAYS];

  const startHour = Number.isInteger(body?.startHour) ? body.startHour : 9;
  const endHour = Number.isInteger(body?.endHour) ? body.endHour : 21;
  if (startHour < 0 || startHour > 23 || endHour < 1 || endHour > 24 || endHour <= startHour) {
    return NextResponse.json({ error: "Invalid hour range." }, { status: 400 });
  }

  let expectedCount: number | null = null;
  if (body?.expectedCount !== undefined && body?.expectedCount !== null && body?.expectedCount !== "") {
    const n = Number(body.expectedCount);
    if (!Number.isInteger(n) || n < 0) {
      return NextResponse.json({ error: "Expected count must be a non-negative whole number." }, { status: 400 });
    }
    expectedCount = n;
  }

  const password = typeof body?.password === "string" ? body.password.trim() : "";
  if (password && password.length < 4) {
    return NextResponse.json({ error: "Password must be at least 4 characters." }, { status: 400 });
  }
  const passwordHash = password ? hashPassword(password) : null;

  // Practically never collides (12-char unambiguous-alphabet nanoid), but guard anyway.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const poll = await prisma.poll.create({
        data: {
          title,
          publicToken: generatePublicToken(),
          days: JSON.stringify(finalDays),
          startHour,
          endHour,
          blockMinutes: 60,
          expectedCount,
          passwordHash,
          ownerId: auth.userId,
        },
      });
      return NextResponse.json({ poll: toPollDTO(poll) }, { status: 201 });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === "P2002" && attempt < 4) continue;
      throw err;
    }
  }
  return NextResponse.json({ error: "Could not generate a unique poll link, try again." }, { status: 500 });
}
