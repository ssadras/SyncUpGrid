import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { generatePublicToken, toPollDTO } from "@/lib/pollShape";
import { ALL_DAYS, POLL_MODES, PollMode } from "@/lib/grid";
import { MAX_RANGE_DAYS, daysBetweenInclusive, normalizeDates, weekdayOf } from "@/lib/dateRange";
import { hashPassword } from "@/lib/password";
import { readJsonBody } from "@/lib/http";
import { MAX_PASSWORD_LENGTH, MAX_TITLE_LENGTH } from "@/lib/limits";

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

  const body = await readJsonBody(req);

  const title = typeof body?.title === "string" ? body.title.trim() : "";
  if (!title) {
    return NextResponse.json({ error: "Title is required." }, { status: 400 });
  }
  if (title.length > MAX_TITLE_LENGTH) {
    return NextResponse.json({ error: `Title must be at most ${MAX_TITLE_LENGTH} characters.` }, { status: 400 });
  }

  // Absent mode means a classic weekly poll; anything else must be a known mode.
  let mode: PollMode = "WEEKLY";
  if (body?.mode !== undefined && body?.mode !== null) {
    if (!POLL_MODES.includes(body.mode)) {
      return NextResponse.json({ error: "Invalid poll mode." }, { status: 400 });
    }
    mode = body.mode;
  }

  let finalDays: string[];
  let dates: string[] | null = null;
  if (mode === "DATES") {
    dates = normalizeDates(body?.dates);
    if (!dates) {
      return NextResponse.json({ error: "Dates must be a list of YYYY-MM-DD dates." }, { status: 400 });
    }
    if (dates.length === 0) {
      return NextResponse.json({ error: "Pick at least one date." }, { status: 400 });
    }
    if (daysBetweenInclusive(dates[0], dates[dates.length - 1]) > MAX_RANGE_DAYS) {
      return NextResponse.json({ error: `All dates must fall within a ${MAX_RANGE_DAYS}-day window.` }, { status: 400 });
    }
    // body.days is ignored here: store the distinct weekdays of the chosen dates (informational only).
    const weekdays = new Set<string>(dates.map(weekdayOf));
    finalDays = ALL_DAYS.filter((d) => weekdays.has(d));
  } else {
    const rawDays = Array.isArray(body?.days) ? body.days : [];
    const days = ALL_DAYS.filter((d) => rawDays.includes(d));
    finalDays = days.length > 0 ? days : [...ALL_DAYS];
  }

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
  if (password.length > MAX_PASSWORD_LENGTH) {
    return NextResponse.json({ error: `Password must be at most ${MAX_PASSWORD_LENGTH} characters.` }, { status: 400 });
  }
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
          mode,
          dates: dates ? JSON.stringify(dates) : null,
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
