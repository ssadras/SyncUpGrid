import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/userAuth";
import { createSession } from "@/lib/session";
import { rateLimitOrResponse } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  // Brute-force guard: a handful of attempts per 15 min per IP.
  const limited = rateLimitOrResponse(req, "login", 10, 15 * 60 * 1000);
  if (limited) return limited;

  const body = await req.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username : "";
  const password = typeof body?.password === "string" ? body.password : "";

  const user = await authenticateUser(username, password);
  if (!user) {
    return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
  }

  await createSession(user.id, user.role);
  return NextResponse.json({ ok: true, role: user.role });
}
