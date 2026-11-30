export type AppErrorCode =
  | "validation"
  | "invalid_code"
  | "capacity_full"
  | "email_taken"
  | "rate_limited"
  | "invalid_credentials"
  | "invalid_link"
  | "same_password"
  | "last_admin"
  | "forbidden"
  | "no_seats"
  | "not_revocable"
  | "unexpected";

export const ERROR_MESSAGES: Record<AppErrorCode, string> = {
  validation: "Revisa los campos marcados.",
  invalid_code: "Código de invitación inválido o vencido.",
  capacity_full: "Cupo lleno: MyCash alcanzó el máximo de usuarios.",
  email_taken: "Ya existe una cuenta con ese correo.",
  rate_limited: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
  invalid_credentials: "Email o contraseña incorrectos.",
  invalid_link: "El enlace no es válido o ya venció. Pide uno nuevo.",
  same_password: "La nueva contraseña debe ser diferente a la actual.",
  last_admin: "No puedes eliminar la cuenta del único administrador.",
  forbidden: "No tienes permiso para hacer esto.",
  no_seats:
    "No hay cupos libres: usuarios registrados + códigos disponibles ya suman el máximo. Revoca un código o espera a que venza.",
  not_revocable: "Solo se pueden revocar códigos disponibles.",
  unexpected: "Ocurrió un error inesperado. Inténtalo de nuevo.",
};

export type FieldErrors = Record<string, string[] | undefined>;

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: AppErrorCode; message: string; fieldErrors?: FieldErrors };

export function fail(error: AppErrorCode, fieldErrors?: FieldErrors): ActionResult<never> {
  return { ok: false, error, message: ERROR_MESSAGES[error], fieldErrors };
}

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}

/** Maps a Postgres `raise exception '<code>'` coming through PostgREST. */
export function dbErrorCode(error: { message?: string } | null): AppErrorCode {
  const known: AppErrorCode[] = [
    "invalid_code",
    "capacity_full",
    "forbidden",
    "no_seats",
    "not_revocable",
    "last_admin",
  ];
  const found = known.find((code) => error?.message?.includes(code));
  return found ?? "unexpected";
}
