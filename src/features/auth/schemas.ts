import { z } from "zod";
import { normalizeInvitationCode } from "@/features/invitations/code";
import { checkPassword } from "./password-policy";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Escribe un correo válido." }));

const newPassword = z.string().superRefine((value, ctx) => {
  const { results } = checkPassword(value);
  for (const rule of results.filter((r) => !r.passed)) {
    ctx.addIssue({ code: "custom", message: rule.label });
  }
});

export const fullNameSchema = z
  .string()
  .trim()
  .min(1, { error: "Escribe tu nombre." })
  .max(60, { error: "Máximo 60 caracteres." });

export const registerSchema = z.object({
  fullName: fullNameSchema,
  email,
  password: newPassword,
  code: z.string().transform((value, ctx) => {
    const normalized = normalizeInvitationCode(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "El código tiene el formato MYC-XXXX-XXXX." });
      return z.NEVER;
    }
    return normalized;
  }),
  acceptPrivacy: z.literal("on", { error: "Debes aceptar la política de privacidad." }),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, { error: "Escribe tu contraseña." }),
});

export const requestResetSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    error: "Las contraseñas no coinciden.",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { error: "Escribe tu contraseña actual." }),
    newPassword,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    error: "Las contraseñas no coinciden.",
    path: ["confirmPassword"],
  });

export const updateProfileSchema = z.object({ fullName: fullNameSchema });

export const deleteAccountSchema = z.object({
  password: z.string().min(1, { error: "Escribe tu contraseña para confirmar." }),
});

/** Turns FormData into a plain object for Zod. */
export function formToObject(formData: FormData): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") result[key] = value;
  }
  return result;
}
