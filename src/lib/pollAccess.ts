import { sealData, unsealData } from "iron-session";
import { cookies } from "next/headers";
import { sessionSecret } from "./secrets";

const COOKIE_NAME = "poll_access";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // ~6 months — "remembered per browser"

interface PollAccessData {
  unlockedPollIds: string[];
}

async function readUnlocked(): Promise<string[]> {
  const jar = await cookies();
  const sealed = jar.get(COOKIE_NAME)?.value;
  if (!sealed) return [];
  try {
    const data = await unsealData<PollAccessData>(sealed, { password: sessionSecret() });
    return Array.isArray(data.unlockedPollIds) ? data.unlockedPollIds : [];
  } catch {
    return [];
  }
}

export async function isPollUnlocked(pollId: string): Promise<boolean> {
  const unlocked = await readUnlocked();
  return unlocked.includes(pollId);
}

/** Marks a poll as password-verified for this browser, remembered long-term. */
export async function unlockPoll(pollId: string): Promise<void> {
  const unlocked = await readUnlocked();
  if (!unlocked.includes(pollId)) unlocked.push(pollId);
  const sealed = await sealData(
    { unlockedPollIds: unlocked } satisfies PollAccessData,
    { password: sessionSecret(), ttl: MAX_AGE_SECONDS }
  );
  const jar = await cookies();
  jar.set(COOKIE_NAME, sealed, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}
