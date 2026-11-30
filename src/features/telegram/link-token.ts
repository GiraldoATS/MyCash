import { createHash, randomBytes } from "node:crypto";

export const LINK_TOKEN_TTL_MINUTES = 10;

/** 24 random bytes → 32 base64url chars (valid Telegram `start` payload: A-Z a-z 0-9 _ -). */
export function generateLinkToken(): string {
  return randomBytes(24).toString("base64url");
}

/** Only the hash is stored (constitution IV). */
export function hashLinkToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isLinkTokenShape(value: string): boolean {
  return /^[A-Za-z0-9_-]{32}$/.test(value);
}
