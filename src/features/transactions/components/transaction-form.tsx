"use client";

import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Field, FormMessage, SubmitButton, fieldErrorsOf } from "@/components/forms";
import { useFormAction } from "@/components/use-form-action";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { categoriesOf, type Kind } from "@/features/telegram/categories";
import { createTransactionAction, updateTransactionAction } from "@/features/transactions/actions";
import type { Tx } from "@/features/transactions/summary";
import { cn } from "@/lib/utils";

const thousands = new Intl.NumberFormat("es-CO");

/** HU-4.1 / HU-4.2: one dialog for creating and editing. */
export function TransactionDialog({
  trigger,
  transaction,
  today,
  open: controlledOpen,
  onOpenChange,
}: {
  trigger?: ReactNode;
  transaction?: Tx;
  today: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = controlledOpen ?? innerOpen;
  const setOpen = onOpenChange ?? setInnerOpen;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{transaction ? "Editar movimiento" : "Nuevo movimiento"}</DialogTitle>
          <DialogDescription>
            {transaction ? "Corrige lo que necesites." : "Registra un gasto o ingreso manualmente."}
          </DialogDescription>
        </DialogHeader>
        {open && <TransactionForm transaction={transaction} today={today} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function TransactionForm({ transaction, today, onDone }: { transaction?: Tx; today: string; onDone: () => void }) {
  const { state, pending, onSubmit } = useFormAction(transaction ? updateTransactionAction : createTransactionAction);
  const [kind, setKind] = useState<Kind>(transaction?.kind ?? "expense");
  const [categoryId, setCategoryId] = useState(transaction?.category_id ?? "");
  const options = categoriesOf(kind);

  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message ?? "Listo.");
      onDone();
    }
  }, [state, onDone]);

  const changeKind = (next: Kind) => {
    setKind(next);
    if (!categoriesOf(next).some((c) => c.id === categoryId)) setCategoryId("");
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      {transaction && <input type="hidden" name="id" value={transaction.id} />}
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="categoryId" value={categoryId} />
      {!state?.ok && <FormMessage state={state} />}

      <div className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1" role="radiogroup" aria-label="Tipo">
        {(["expense", "income"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => changeKind(k)}
            className={cn(
              "rounded-md py-1.5 text-sm font-medium transition-colors",
              kind === k ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {k === "expense" ? "💸 Gasto" : "💰 Ingreso"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Monto"
          name="amount"
          inputMode="numeric"
          placeholder="25.000"
          defaultValue={transaction ? thousands.format(transaction.amount) : undefined}
          errors={fieldErrorsOf(state, "amount")}
        />
        <Field
          label="Fecha"
          name="occurredOn"
          type="date"
          max={today}
          defaultValue={transaction?.occurred_on ?? today}
          errors={fieldErrorsOf(state, "occurredOn")}
        />
      </div>
      <Field
        label="Descripción"
        name="description"
        maxLength={200}
        placeholder="Almuerzo"
        defaultValue={transaction?.description}
        errors={fieldErrorsOf(state, "description")}
      />
      <div className="grid gap-2">
        <Label htmlFor="category">Categoría</Label>
        <Select value={categoryId} onValueChange={setCategoryId}>
          <SelectTrigger id="category" className="h-10 w-full" aria-invalid={fieldErrorsOf(state, "categoryId") ? true : undefined}>
            <SelectValue placeholder="Elige una categoría" />
          </SelectTrigger>
          <SelectContent>
            {options.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.emoji} {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {fieldErrorsOf(state, "categoryId") && (
          <p className="text-destructive text-sm">{fieldErrorsOf(state, "categoryId")?.[0]}</p>
        )}
      </div>
      <SubmitButton pending={pending}>{transaction ? "Guardar cambios" : "Crear movimiento"}</SubmitButton>
    </form>
  );
}

export function NewTransactionButton({ today }: { today: string }) {
  return <TransactionDialog today={today} trigger={<Button>+ Nuevo movimiento</Button>} />;
}
