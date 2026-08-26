import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

// scrypt (Node's built-in, no extra dependency) with a random per-password
// salt. Stored as "salt:hash", both hex. Good enough for a shared poll
// passcode — this isn't protecting anything as sensitive as an account
// password, but it shouldn't sit in the database in plain text either.
const KEY_LENGTH = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const hashBuf = Buffer.from(hash, "hex");
  const candidateBuf = scryptSync(password, salt, KEY_LENGTH);
  if (hashBuf.length !== candidateBuf.length) return false;
  return timingSafeEqual(hashBuf, candidateBuf);
}
