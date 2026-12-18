import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { toUserDTO } from "@/lib/pollShape";
import { readJsonBody } from "@/lib/http";
import { MAX_DISPLAY_NAME_LENGTH, MAX_PASSWORD_LENGTH, MAX_USERNAME_LENGTH } from "@/lib/limits";

export async function GET() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { polls: true } } },
  });

  return NextResponse.json({ users: users.map(toUserDTO) });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const body = await readJsonBody(req);

  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const displayName = typeof body?.displayName === "string" ? body.displayName.trim() : "";
  const role = body?.role === "ADMIN" ? "ADMIN" : "USER";

  if (username.length > MAX_USERNAME_LENGTH) {
    return NextResponse.json({ error: `Username must be at most ${MAX_USERNAME_LENGTH} characters.` }, { status: 400 });
  }
  if (!username) {
    return NextResponse.json({ error: "Username is required." }, { status: 400 });
  }
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
    return NextResponse.json(
      { error: "Username must be 3–32 characters: letters, numbers, dots, dashes, underscores." },
      { status: 400 }
    );
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return NextResponse.json({ error: `Password must be at most ${MAX_PASSWORD_LENGTH} characters.` }, { status: 400 });
  }
  if (!password || password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }
  if (displayName.length > MAX_DISPLAY_NAME_LENGTH) {
    return NextResponse.json({ error: `Display name must be at most ${MAX_DISPLAY_NAME_LENGTH} characters.` }, { status: 400 });
  }
  if (!displayName) {
    return NextResponse.json({ error: "Display name is required." }, { status: 400 });
  }

  try {
    const user = await prisma.user.create({
      data: { username, passwordHash: hashPassword(password), displayName, role },
    });
    return NextResponse.json({ user: toUserDTO(user) }, { status: 201 });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json({ error: "That username is already taken." }, { status: 409 });
    }
    throw err;
  }
}
