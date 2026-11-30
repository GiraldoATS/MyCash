"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Copy, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Field, FormMessage, SubmitButton, fieldErrorsOf } from "@/components/forms";
import { useFormAction } from "@/components/use-form-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createInvitationAction, revokeInvitationAction } from "@/features/invitations/actions";
import type { InvitationRow, InvitationStatus } from "@/features/invitations/queries";

const STATUS: Record<InvitationStatus, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  available: { label: "Disponible", variant: "default" },
  used: { label: "Usado", variant: "secondary" },
  expired: { label: "Vencido", variant: "outline" },
  revoked: { label: "Revocado", variant: "destructive" },
};

const dateFormat = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Bogota",
});

function CopyButton({ value, label, icon: Icon }: { value: string; label: string; icon: typeof Copy }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? <Check /> : <Icon />}
      {copied ? "Copiado" : label}
    </Button>
  );
}

export function CreateInvitationForm({ siteUrl, disabled }: { siteUrl: string; disabled: boolean }) {
  const { state, pending, onSubmit } = useFormAction(createInvitationAction);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  const code = state?.ok ? state.data.code : null;
  return (
    <div className="grid gap-4">
      <form ref={formRef} onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end" noValidate>
        <Field
          label="Nota (opcional)"
          name="note"
          placeholder="Ej. Mamá"
          maxLength={60}
          errors={fieldErrorsOf(state, "note")}
        />
        <SubmitButton pending={pending} disabled={disabled || pending} className="sm:w-auto">
          Generar código
        </SubmitButton>
      </form>
      {!state?.ok && <FormMessage state={state} />}
      {code && (
        <div className="bg-muted/50 grid gap-3 rounded-lg border p-4">
          <p className="text-muted-foreground text-sm">Comparte este código. Sirve para una sola persona y vence en 7 días.</p>
          <p data-testid="new-invitation-code" className="font-mono text-2xl font-semibold tracking-widest">{code}</p>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={code} label="Copiar código" icon={Copy} />
            <CopyButton value={`${siteUrl}/registro?codigo=${code}`} label="Copiar enlace de registro" icon={Link2} />
          </div>
        </div>
      )}
    </div>
  );
}

export function InvitationsTable({ invitations }: { invitations: InvitationRow[] }) {
  const [pending, startTransition] = useTransition();

  const revoke = (id: string) => {
    const formData = new FormData();
    formData.set("id", id);
    startTransition(async () => {
      const result = await revokeInvitationAction(formData);
      if (result.ok) toast.success(result.message ?? "Código revocado.");
      else toast.error(result.message);
    });
  };

  if (invitations.length === 0) {
    return <p className="text-muted-foreground py-8 text-center text-sm">Aún no has generado códigos.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Código</TableHead>
            <TableHead>Nota</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>Detalle</TableHead>
            <TableHead className="text-right">Acción</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invitations.map((inv) => (
            <TableRow key={inv.id}>
              <TableCell className="font-mono">{inv.code}</TableCell>
              <TableCell className="text-muted-foreground">{inv.note ?? "—"}</TableCell>
              <TableCell>
                <Badge variant={STATUS[inv.status].variant}>{STATUS[inv.status].label}</Badge>
              </TableCell>
              <TableCell className="text-muted-foreground text-sm">
                {inv.status === "used" && inv.used_at
                  ? `${inv.used_by_name ?? "Cuenta eliminada"}${inv.used_by_email ? ` (${inv.used_by_email})` : ""} · ${dateFormat.format(new Date(inv.used_at))}`
                  : inv.status === "available"
                    ? `Vence ${dateFormat.format(new Date(inv.expires_at))}`
                    : `Creado ${dateFormat.format(new Date(inv.created_at))}`}
              </TableCell>
              <TableCell className="text-right">
                {inv.status === "available" && (
                  <Button variant="ghost" size="sm" disabled={pending} onClick={() => revoke(inv.id)}>
                    Revocar
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
