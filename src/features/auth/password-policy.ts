export type PasswordRule = {
  id: "length" | "letter" | "digit" | "max";
  label: string;
  test: (password: string) => boolean;
};

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt (used by Supabase Auth) only considers the first 72 bytes. */
export const PASSWORD_MAX_LENGTH = 72;

export const PASSWORD_RULES: PasswordRule[] = [
  {
    id: "length",
    label: `Mínimo ${PASSWORD_MIN_LENGTH} caracteres`,
    test: (p) => p.length >= PASSWORD_MIN_LENGTH,
  },
  { id: "letter", label: "Al menos una letra", test: (p) => /[A-Za-z]/.test(p) }, // same rule as Supabase "letters_digits"
  { id: "digit", label: "Al menos un número", test: (p) => /\d/.test(p) },
  {
    id: "max",
    label: `Máximo ${PASSWORD_MAX_LENGTH} caracteres`,
    test: (p) => new TextEncoder().encode(p).length <= PASSWORD_MAX_LENGTH,
  },
];

export function checkPassword(password: string) {
  const results = PASSWORD_RULES.map((rule) => ({ ...rule, passed: rule.test(password) }));
  return { valid: results.every((r) => r.passed), results };
}
