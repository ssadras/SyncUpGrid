import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, requirePollAccess } from "@/lib/auth";
import { toPollDTO, toResponseDTO } from "@/lib/pollShape";
import { sanitizeGrid } from "@/lib/grid";
import { readJsonBody } from "@/lib/http";
import { MAX_RESPONDENT_NAME_LENGTH } from "@/lib/limits";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; responseId: string }> }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  const { id, responseId } = await params;
  const access = await requirePollAccess(id, auth);
  if (access instanceof NextResponse) return access;

  const existing = await prisma.response.findUnique({ where: { id: responseId } });
  if (!existing || existing.pollId !== id) {
    return NextResponse.json({ error: "Response not found" }, { status: 404 });
  }

  const body = await readJsonBody(req);
  const data: { name?: string; grid?: string } = {};

  if (typeof body?.name === "string") {
    const name = body.name.trim();
    if (!name) return NextResponse.json({ error: "Name cannot be empty." }, { status: 400 });
    if (name.length > MAX_RESPONDENT_NAME_LENGTH) {
      return NextResponse.json({ error: `Name must be at most ${MAX_RESPONDENT_NAME_LENGTH} characters.` }, { status: 400 });
    }
    data.name = name;
  }
  if (body?.grid !== undefined) {
    if (typeof body.grid !== "object" || body.grid === null) {
      return NextResponse.json({ error: "Grid data is invalid." }, { status: 400 });
    }
    // Drop anything that isn't a real cell of this poll with a valid state.
    const grid = sanitizeGrid(toPollDTO(access), body.grid);
    if (!grid) return NextResponse.json({ error: "Grid data is invalid." }, { status: 400 });
    data.grid = JSON.stringify(grid);
  }

  try {
    const updated = await prisma.response.update({ where: { id: responseId }, data });
    return NextResponse.json({ response: toResponseDTO(updated) });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { error: "Another response with that name already exists for this poll." },
        { status: 409 }
      );
    }
    throw err;
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; responseId: string }> }
) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  const { id, responseId } = await params;
  const access = await requirePollAccess(id, auth);
  if (access instanceof NextResponse) return access;

  const existing = await prisma.response.findUnique({ where: { id: responseId } });
  if (!existing || existing.pollId !== id) {
    return NextResponse.json({ error: "Response not found" }, { status: 404 });
  }

  await prisma.response.delete({ where: { id: responseId } });
  return NextResponse.json({ ok: true });
}
