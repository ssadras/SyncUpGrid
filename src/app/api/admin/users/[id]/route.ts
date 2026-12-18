import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { toUserDTO } from "@/lib/pollShape";
import { readJsonBody } from "@/lib/http";
import { MAX_DISPLAY_NAME_LENGTH, MAX_PASSWORD_LENGTH } from "@/lib/limits";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const body = await readJsonBody(req);

  const data: { displayName?: string; role?: string; passwordHash?: string } = {};

  if (typeof body?.displayName === "string") {
    const displayName = body.displayName.trim();
    if (displayName.length > MAX_DISPLAY_NAME_LENGTH) {
      return NextResponse.json({ error: `Display name must be at most ${MAX_DISPLAY_NAME_LENGTH} characters.` }, { status: 400 });
    }
    if (!displayName) return NextResponse.json({ error: "Display name cannot be empty." }, { status: 400 });
    data.displayName = displayName;
  }
  if (typeof body?.role === "string") {
    if (body.role !== "ADMIN" && body.role !== "USER") {
      return NextResponse.json({ error: "Role must be ADMIN or USER." }, { status: 400 });
    }
    if (id === auth.userId && body.role !== "ADMIN") {
      return NextResponse.json({ error: "You can't demote your own account." }, { status: 400 });
    }
    data.role = body.role;
  }
  if (typeof body?.password === "string" && body.password) {
    if (body.password.length > MAX_PASSWORD_LENGTH) {
      return NextResponse.json({ error: `Password must be at most ${MAX_PASSWORD_LENGTH} characters.` }, { status: 400 });
    }
    if (body.password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
    }
    data.passwordHash = hashPassword(body.password);
  }

  try {
    const user = await prisma.user.update({ where: { id }, data });
    return NextResponse.json({ user: toUserDTO(user) });
  } catch {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;

  if (id === auth.userId) {
    return NextResponse.json({ error: "You can't delete your own account while signed in." }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

  if (target.role === "ADMIN") {
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
    if (adminCount <= 1) {
      return NextResponse.json({ error: "Can't delete the last remaining admin account." }, { status: 400 });
    }
  }

  // Cascades: deletes this user's polls (and those polls' responses), per
  // schema.prisma's onDelete: Cascade on Poll.owner. Responses this user
  // submitted to OTHER people's polls are kept (respondentUserId -> SetNull).
  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
