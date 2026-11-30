"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Field, FormMessage, SubmitButton, fieldErrorsOf } from "@/components/forms";
import { useFormAction } from "@/components/use-form-action";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { changePasswordAction, deleteAccountAction, updateProfileAction } from "@/features/auth/actions";
import { PasswordChecklist } from "./password-checklist";

export function ProfileForm({ fullName, email }: { fullName: string; email: string }) {
  const { state, pending, onSubmit } = useFormAction(updateProfileAction);
  useEffect(() => {
    if (state?.ok && state.message) toast.success(state.message);
  }, [state]);
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      {!state?.ok && <FormMessage state={state} />}
      <Field label="Correo" name="email" value={email} disabled readOnly hint="El correo no se puede cambiar." />
      <Field
        label="Nombre"
        name="fullName"
        defaultValue={fullName}
        maxLength={60}
        required
        hint="Es el nombre con el que te saludará el bot."
        errors={fieldErrorsOf(state, "fullName")}
      />
      <SubmitButton pending={pending} className="sm:w-auto sm:justify-self-start">
        Guardar
      </SubmitButton>
    </form>
  );
}

export function ChangePasswordForm() {
  const { state, pending, onSubmit } = useFormAction(changePasswordAction);
  const [password, setPassword] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message ?? "Contraseña actualizada.");
      formRef.current?.reset();
    }
  }, [state]);
  return (
    <form ref={formRef} onSubmit={onSubmit} onReset={() => setPassword("")} className="grid gap-4" noValidate>
      {!state?.ok && <FormMessage state={state} />}
      <Field
        label="Contraseña actual"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        required
        errors={fieldErrorsOf(state, "currentPassword")}
      />
      <div className="grid gap-2">
        <Field
          label="Nueva contraseña"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          errors={fieldErrorsOf(state, "newPassword")}
        />
        <PasswordChecklist password={password} />
      </div>
      <Field
        label="Confirmar nueva contraseña"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        errors={fieldErrorsOf(state, "confirmPassword")}
      />
      <SubmitButton pending={pending} className="sm:w-auto sm:justify-self-start">
        Cambiar contraseña
      </SubmitButton>
    </form>
  );
}

export function DeleteAccountDialog() {
  const { state, pending, onSubmit } = useFormAction(deleteAccountAction);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="destructive">Eliminar mi cuenta</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Eliminar tu cuenta?</DialogTitle>
          <DialogDescription>
            Se borrarán de forma permanente todos tus datos: movimientos, presupuestos y la vinculación con
            Telegram. Esta acción no se puede deshacer.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormMessage state={state} />
          <Field
            label="Escribe tu contraseña para confirmar"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            errors={fieldErrorsOf(state, "password")}
          />
          <DialogFooter>
            <SubmitButton pending={pending} variant="destructive" className="sm:w-auto">
              Eliminar definitivamente
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
