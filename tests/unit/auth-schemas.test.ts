import { describe, expect, it } from "vitest";
import { checkPassword } from "@/features/auth/password-policy";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/features/auth/schemas";
import { safeRedirectPath } from "@/lib/safe-redirect";

describe("password policy (RF-006)", () => {
  it.each(["abcdefg1", "Contraseña2026", "12345678a"])("accepts %j", (p) => {
    expect(checkPassword(p).valid).toBe(true);
  });

  it.each([
    ["abc1", "length"],
    ["abcdefgh", "digit"],
    ["12345678", "letter"],
    ["a1".repeat(37), "max"],
  ])("rejects %j because of %s", (p, rule) => {
    const failed = checkPassword(p).results.filter((r) => !r.passed).map((r) => r.id);
    expect(failed).toContain(rule);
  });
});

const validRegistration = {
  fullName: "  Ana Gómez ",
  email: " Ana@Correo.COM ",
  password: "clave2026",
  code: "myc-7k4p-q2xd",
  acceptPrivacy: "on",
};

describe("registerSchema (HU-1)", () => {
  it("normalizes valid input", () => {
    const result = registerSchema.parse(validRegistration);
    expect(result).toEqual({
      fullName: "Ana Gómez",
      email: "ana@correo.com",
      password: "clave2026",
      code: "MYC-7K4P-Q2XD",
      acceptPrivacy: "on",
    });
  });

  it("requires accepting the privacy policy (RF-007)", () => {
    const rest: Partial<typeof validRegistration> = { ...validRegistration };
    delete rest.acceptPrivacy;
    expect(registerSchema.safeParse(rest).success).toBe(false);
  });

  it("rejects malformed codes", () => {
    expect(registerSchema.safeParse({ ...validRegistration, code: "hola" }).success).toBe(false);
  });

  it("rejects weak passwords", () => {
    expect(registerSchema.safeParse({ ...validRegistration, password: "corta" }).success).toBe(false);
  });

  it("rejects names longer than 60 characters", () => {
    expect(registerSchema.safeParse({ ...validRegistration, fullName: "a".repeat(61) }).success).toBe(false);
  });
});

describe("other auth schemas", () => {
  it("login requires a valid email", () => {
    expect(loginSchema.safeParse({ email: "no-es-email", password: "x" }).success).toBe(false);
  });

  it("reset requires matching passwords", () => {
    const r = resetPasswordSchema.safeParse({ password: "clave2026", confirmPassword: "clave2027" });
    expect(r.success).toBe(false);
  });

  it("change password validates the new password", () => {
    const r = changePasswordSchema.safeParse({
      currentPassword: "vieja123",
      newPassword: "nueva",
      confirmPassword: "nueva",
    });
    expect(r.success).toBe(false);
  });
});

describe("safeRedirectPath", () => {
  it.each([
    ["/cuenta", "/cuenta"],
    ["https://evil.com", "/dashboard"],
    ["//evil.com", "/dashboard"],
    ["/\\evil.com", "/dashboard"],
    [undefined, "/dashboard"],
  ])("%j → %j", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected);
  });
});
