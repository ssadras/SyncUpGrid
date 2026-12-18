/** Input length caps, enforced server-side (and mirrored as maxLength on the client inputs). */
export const MAX_TITLE_LENGTH = 200;
export const MAX_RESPONDENT_NAME_LENGTH = 100;
export const MAX_DISPLAY_NAME_LENGTH = 100;
export const MAX_USERNAME_LENGTH = 64;
// Passwords are scrypt-hashed, so an unbounded one is a cheap CPU/memory lever.
export const MAX_PASSWORD_LENGTH = 200;
