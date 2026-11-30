"use client";

import { useState, useTransition } from "react";
import { Image as ImageIcon, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deleteTransactionAction } from "@/features/transactions/actions";
import { formatCOP } from "@/features/transactions/format";
import type { Tx } from "@/features/transactions/summary";
import { TransactionDialog } from "./transaction-form";

/** Row menu: edit, view receipt, delete (HU-4.2 – 4.4). */
export function TransactionActions({ transaction, today }: { transaction: Tx; today: string }) {
  const [confirm, setConfirm] = useState(false);
  const [receipt, setReceipt] = useState(false);
  const [edit, setEdit] = useState(false);
  const [pending, startTransition] = useTransition();
  const [imageError, setImageError] = useState(false);

  const remove = () =>
    startTransition(async () => {
      const result = await deleteTransactionAction(transaction.id);
      if (result.ok) {
        toast.success(result.message ?? "Eliminado.");
        setConfirm(false);
      } else toast.error(result.message);
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Acciones para ${transaction.description}`}>
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setEdit(true)}>
            <Pencil /> Editar
          </DropdownMenuItem>
          {transaction.receipt_file_id && (
            <DropdownMenuItem onSelect={() => setReceipt(true)}>
              <ImageIcon /> Ver comprobante
            </DropdownMenuItem>
          )}
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirm(true)}>
            <Trash2 /> Eliminar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Dialogs live outside the menu so closing the menu never unmounts them. */}
      <TransactionDialog today={today} transaction={transaction} open={edit} onOpenChange={setEdit} />

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>¿Eliminar este movimiento?</DialogTitle>
            <DialogDescription>
              {transaction.description} · {formatCOP(transaction.amount)}. Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={remove} disabled={pending}>
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={receipt} onOpenChange={(open) => { setReceipt(open); setImageError(false); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Comprobante</DialogTitle>
            <DialogDescription>Se carga desde Telegram; MyCash no guarda la imagen.</DialogDescription>
          </DialogHeader>
          {receipt &&
            (imageError ? (
              <p className="text-muted-foreground py-8 text-center text-sm">No se pudo cargar el comprobante.</p>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- private, uncached image proxied on demand
              <img
                src={`/api/receipts/${transaction.id}`}
                alt={`Comprobante de ${transaction.description}`}
                className="max-h-[70vh] w-full rounded-lg border object-contain"
                onError={() => setImageError(true)}
              />
            ))}
        </DialogContent>
      </Dialog>
    </>
  );
}
