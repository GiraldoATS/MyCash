"use client";

import { useState } from "react";
import Link from "next/link";
import { Field, FormMessage, SubmitButton, fieldErrorsOf } from "@/components/forms";
import { useFormAction } from "@/components/use-form-action";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  loginAction,
  registerAction,
  requestPasswordResetAction,
  resetPasswordAction,
} from "@/features/auth/actions";
import { PasswordChecklist } from "./password-checklist";

export function LoginForm({ next }: { next?: string }) {
  const { state, pending, onSubmit } = useFormAction(loginAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <FormMessage state={state} />
      <Field label="Correo" name="email" type="email" autoComplete="email" required errors={fieldErrorsOf(state, "email")} />
      <div className="grid gap-2">
        <Field
          label="Contraseña"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          errors={fieldErrorsOf(state, "password")}
        />
        <Link href="/recuperar" className="text-muted-foreground hover:text-foreground justify-self-end text-sm">
          ¿Olvidaste tu contraseña?
        </Link>
      </div>
      <SubmitButton pending={pending}>Iniciar sesión</SubmitButton>
    </form>
  );
}

export function RegisterForm({ initialCode }: { initialCode?: string }) {
  const { state, pending, onSubmit } = useFormAction(registerAction);
  const [password, setPassword] = useState("");
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <Field
        label="Código de invitación"
        name="code"
        defaultValue={initialCode}
        placeholder="MYC-XXXX-XXXX"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        required
        className="font-mono tracking-wider uppercase"
        errors={fieldErrorsOf(state, "code")}
      />
      <Field label="Nombre" name="fullName" autoComplete="name" maxLength={60} required errors={fieldErrorsOf(state, "fullName")} />
      <Field label="Correo" name="email" type="email" autoComplete="email" required errors={fieldErrorsOf(state, "email")} />
      <div className="grid gap-2">
        <Field
          label="Contraseña"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          errors={fieldErrorsOf(state, "password")}
        />
        <PasswordChecklist password={password} />
      </div>
      <div className="grid gap-2">
        <div className="flex items-start gap-2">
          <Checkbox id="acceptPrivacy" name="acceptPrivacy" className="mt-0.5" />
          <Label htmlFor="acceptPrivacy" className="text-sm leading-snug font-normal">
            <span>
              Acepto la{" "}
              <Link href="/privacidad" target="_blank" className="text-primary underline underline-offset-4">
                política de privacidad
              </Link>{" "}
              y el tratamiento de mis datos.
            </span>
          </Label>
        </div>
        {fieldErrorsOf(state, "acceptPrivacy") && (
          <p className="text-destructive text-sm">{fieldErrorsOf(state, "acceptPrivacy")?.[0]}</p>
        )}
      </div>
      <SubmitButton pending={pending}>Crear cuenta</SubmitButton>
    </form>
  );
}

export function RequestResetForm() {
  const { state, pending, onSubmit } = useFormAction(requestPasswordResetAction);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <Field label="Correo" name="email" type="email" autoComplete="email" required errors={fieldErrorsOf(state, "email")} />
      <SubmitButton pending={pending}>Enviar enlace</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm() {
  const { state, pending, onSubmit } = useFormAction(resetPasswordAction);
  const [password, setPassword] = useState("");
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-2">
        <Field
          label="Nueva contraseña"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          errors={fieldErrorsOf(state, "password")}
        />
        <PasswordChecklist password={password} />
      </div>
      <Field
        label="Confirmar contraseña"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        errors={fieldErrorsOf(state, "confirmPassword")}
      />
      <SubmitButton pending={pending}>Guardar contraseña</SubmitButton>
    </form>
  );
}
