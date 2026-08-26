import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Used by the Docker HEALTHCHECK and any future reverse proxy / orchestrator.
// Deliberately unauthenticated (health checks shouldn't need credentials)
// and deliberately minimal (just proves the DB connection is alive).
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok" });
  } catch (err) {
    console.error("[health] Database check failed:", err);
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}
