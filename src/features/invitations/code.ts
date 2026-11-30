/** Characters without look-alikes (no I, L, O, 0, 1). Must match the DB check constraint. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_PREFIX = "MYC";
const GROUP_LENGTH = 4;
const BODY_LENGTH = GROUP_LENGTH * 2;

type RandomBytes = (length: number) => Uint8Array;

const defaultRandomBytes: RandomBytes = (length) =>
  crypto.getRandomValues(new Uint8Array(length));

/**
 * Generates a code like `MYC-7K4P-Q2XD` using rejection sampling so every
 * character of the alphabet has the same probability.
 */
export function generateInvitationCode(randomBytes: RandomBytes = defaultRandomBytes): string {
  const limit = 256 - (256 % CODE_ALPHABET.length);
  let body = "";
  while (body.length < BODY_LENGTH) {
    for (const byte of randomBytes(BODY_LENGTH * 2)) {
      if (byte < limit) body += CODE_ALPHABET[byte % CODE_ALPHABET.length];
      if (body.length === BODY_LENGTH) break;
    }
  }
  return formatCode(body);
}

/**
 * Accepts user input in any case, with or without spaces, dashes or prefix.
 * Returns the canonical form or `null` if it can never be a valid code.
 */
export function normalizeInvitationCode(input: string): string | null {
  let compact = input.toUpperCase().replace(/[\s-]/g, "");
  if (compact.startsWith(CODE_PREFIX) && compact.length === CODE_PREFIX.length + BODY_LENGTH) {
    compact = compact.slice(CODE_PREFIX.length);
  }
  if (compact.length !== BODY_LENGTH) return null;
  for (const char of compact) {
    if (!CODE_ALPHABET.includes(char)) return null;
  }
  return formatCode(compact);
}

function formatCode(body: string): string {
  return `${CODE_PREFIX}-${body.slice(0, GROUP_LENGTH)}-${body.slice(GROUP_LENGTH)}`;
}
