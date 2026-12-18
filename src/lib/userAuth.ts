import { prisma } from "./prisma";
import { hashPassword, verifyPassword } from "./password";
import type { UserRole } from "./session";

export interface AuthenticatedUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
}

// Verified against when the username doesn't exist, so a miss costs the same
// scrypt run as a wrong password and response timing can't reveal which
// usernames are real.
const DUMMY_HASH = hashPassword("dummy-password-for-timing-only");

/** Checks username/password against the User table. Returns the user on success, null otherwise. */
export async function authenticateUser(
  username: string,
  password: string
): Promise<AuthenticatedUser | null> {
  const trimmed = username.trim();
  if (!trimmed || !password) return null;

  const user = await prisma.user.findUnique({ where: { username: trimmed } });
  if (!user) {
    verifyPassword(password, DUMMY_HASH);
    return null;
  }
  if (!verifyPassword(password, user.passwordHash)) return null;

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role as UserRole,
  };
}
