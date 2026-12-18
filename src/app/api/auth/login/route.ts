import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/userAuth";
import { createSession } from "@/lib/session";
import { checkRateLimit, rateLimitOrResponse, tooManyRequestsResponse } from "@/lib/rateLimit";
import { readJsonBody } from "@/lib/http";
import { MAX_PASSWORD_LENGTH, MAX_USERNAME_LENGTH } from "@/lib/limits";

export async function POST(req: NextRequest) {
  // Brute-force guard: a handful of attempts per 15 min per IP.
  const limited = rateLimitOrResponse(req, "login", 10, 15 * 60 * 1000);
  if (limited) return limited;

  const body = await readJsonBody(req);
  const username = typeof body?.username === "string" ? body.username : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (username.length > MAX_USERNAME_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    return NextResponse.json({ error: "Invalid username or password." }, { status: 400 });
  }

  // Also cap attempts per target account, so rotating IPs can't be used to
  // brute-force one username.
  const userLimited = tooManyRequestsResponse(
    checkRateLimit(`login-user:${username.trim().toLowerCase()}`, 10, 15 * 60 * 1000)
  );
  if (userLimited) return userLimited;

  const user = await authenticateUser(username, password);
  if (!user) {
    return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
  }

  await createSession(user.id, user.role);
  return NextResponse.json({ ok: true, role: user.role });
}
