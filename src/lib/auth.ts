import { NextResponse } from "next/server";
import { getSession, SessionData } from "./session";
import { prisma } from "./prisma";
import type { Poll, User } from "@prisma/client";
import type { UserRole } from "./session";

/**
 * Resolves the session cookie to a still-existing user, for Server
 * Components/pages. A session can outlive its account — e.g. an admin
 * deletes a user who's still signed in elsewhere — so this always
 * double-checks against the User table rather than trusting the cookie's
 * claims forever. Skipping this check is what causes a redirect loop: a
 * page trusting the cookie sends you to /dashboard, whose layout checks the
 * DB, finds no user, and bounces you right back to /login.
 *
 * Deliberately does NOT clear the stale cookie here — Next.js only allows
 * writing cookies from a Server Action or Route Handler, not during a page
 * render. The orphaned cookie is harmless since every check re-verifies
 * against the DB; it gets overwritten the next time they actually log in.
 */
export async function getValidSession(): Promise<{ session: SessionData; user: User } | null> {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) return null;
  // The cookie's role can be stale (e.g. an admin was demoted after login), so
  // hand back the live role from the DB rather than the sealed one.
  return { session: { ...session, role: user.role as UserRole }, user };
}

/**
 * Route-handler auth guards. Usage:
 *
 *   const auth = await requireUser();
 *   if (auth instanceof NextResponse) return auth;
 *   // auth.userId, auth.role are available here
 */
export async function requireUser(): Promise<SessionData | NextResponse> {
  const valid = await getValidSession();
  if (!valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return valid.session;
}

export async function requireAdmin(): Promise<SessionData | NextResponse> {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;
  if (auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  return auth;
}

/**
 * Fetches a poll and verifies the caller may manage it (owner, or an admin).
 * Returns a 404 (not 403) on access-denied, so a non-owner can't tell the
 * difference between "doesn't exist" and "exists but isn't yours".
 */
export async function requirePollAccess(
  pollId: string,
  session: SessionData
): Promise<Poll | NextResponse> {
  const poll = await prisma.poll.findUnique({ where: { id: pollId } });
  if (!poll || (poll.ownerId !== session.userId && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Poll not found" }, { status: 404 });
  }
  return poll;
}
