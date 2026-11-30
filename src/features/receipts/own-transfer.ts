import { normalize } from "@/features/telegram/categories";

const STOP = new Set(["de", "del", "la", "las", "los", "y", "e"]);

function tokens(name: string): Set<string> {
  return new Set(
    normalize(name)
      .split(/[^a-z]+/)
      .filter((t) => t.length >= 2 && !STOP.has(t)),
  );
}

/**
 * RF-006: is the counterparty the account holder? Case, accents and surname
 * order do not matter. Needs two shared name parts (or the full name when the
 * profile has a single word) to avoid false positives on common first names.
 */
export function isOwnName(profileName: string, counterparty: string | null): boolean {
  if (!counterparty) return false;
  const mine = tokens(profileName);
  const theirs = tokens(counterparty);
  if (mine.size === 0 || theirs.size === 0) return false;
  let shared = 0;
  for (const t of mine) if (theirs.has(t)) shared++;
  return mine.size === 1 ? shared === 1 && theirs.size <= 2 : shared >= 2;
}
