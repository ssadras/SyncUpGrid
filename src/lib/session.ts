import { sealData, unsealData } from "iron-session";
import { cookies } from "next/headers";
import { sessionSecret } from "./secrets";

const COOKIE_NAME = "app_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export type UserRole = "ADMIN" | "USER";

export interface SessionData {
  userId: string;
  role: UserRole;
}

export async function createSession(userId: string, role: UserRole): Promise<void> {
  const sealed = await sealData({ userId, role } satisfies SessionData, {
    password: sessionSecret(),
    ttl: MAX_AGE_SECONDS,
  });
  const jar = await cookies();
  jar.set(COOKIE_NAME, sealed, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

export async function getSession(): Promise<SessionData | null> {
  const jar = await cookies();
  const sealed = jar.get(COOKIE_NAME)?.value;
  if (!sealed) return null;
  try {
    const data = await unsealData<SessionData>(sealed, { password: sessionSecret() });
    if (!data.userId || (data.role !== "ADMIN" && data.role !== "USER")) return null;
    return data;
  } catch {
    return null;
  }
}
