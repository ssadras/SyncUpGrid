import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, requirePollAccess } from "@/lib/auth";
import { toPollDTO, toResponseDTO } from "@/lib/pollShape";
import { buildCsv } from "@/lib/csv";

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
    orderBy: { name: "asc" },
  });

  const dto = toPollDTO(access);
  const csv = buildCsv(dto, responses.map(toResponseDTO));

  const slug = dto.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "poll";

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-availability.csv"`,
    },
  });
}
