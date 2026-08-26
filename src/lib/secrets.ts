// Central place that reads and sanity-checks SESSION_SECRET, used to
// seal/unseal both the app session cookie and the poll-access cookie.
//
// Note: the "refuse to run with default credentials in production" check
// for the bootstrap admin account now lives in scripts/seed-admin.cjs (it
// runs at seed time against the DB-stored account, not per-login against an
// env var — see that script for details).

const PLACEHOLDER_SESSION_SECRET = "dev-only-secret-please-change-me-32chars-min";

export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET is missing or too short (need >= 32 chars) — set it in .env"
    );
  }
  if (process.env.NODE_ENV === "production" && secret === PLACEHOLDER_SESSION_SECRET) {
    throw new Error(
      "SESSION_SECRET is still the placeholder from .env.example — set a real generated " +
        "secret before running in production (see README)."
    );
  }
  return secret;
}
