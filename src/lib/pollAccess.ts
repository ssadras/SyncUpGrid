import { createHash } from "crypto";
import { sealData, unsealData } from "iron-session";
import { cookies } from "next/headers";
import { sessionSecret } from "./secrets";

const COOKIE_NAME = "poll_access";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // ~6 months — "remembered per browser"

// Each entry is `${pollId}:${fingerprint}`, where the fingerprint is derived
// from the poll's current passwordHash — so changing or removing the password
// invalidates every previously issued unlock. Old bare-id entries never match
// and those browsers are simply asked for the password again.
interface PollAccessData {
  unlockedPollIds: string[];
}

function unlockEntry(pollId: string, passwordHash: string | null): string {
  const fingerprint = createHash("sha256").update(passwordHash ?? "").digest("hex").slice(0, 16);
  return `${pollId}:${fingerprint}`;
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

export async function isPollUnlocked(pollId: string, passwordHash: string | null): Promise<boolean> {
  const unlocked = await readUnlocked();
  return unlocked.includes(unlockEntry(pollId, passwordHash));
}

/** Marks a poll as password-verified for this browser, remembered long-term. */
export async function unlockPoll(pollId: string, passwordHash: string | null): Promise<void> {
  const unlocked = await readUnlocked();
  const entry = unlockEntry(pollId, passwordHash);
  if (!unlocked.includes(entry)) unlocked.push(entry);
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
