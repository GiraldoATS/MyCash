import { Camera, Globe, MessageSquareText } from "lucide-react";
import { categoryById } from "@/features/telegram/categories";
import { formatCOP, formatShortDate } from "@/features/transactions/format";
import type { Tx } from "@/features/transactions/summary";
import { cn } from "@/lib/utils";
import { TransactionActions } from "./transaction-actions";

const SOURCE = {
  telegram_text: { icon: MessageSquareText, label: "Telegram" },
  telegram_photo: { icon: Camera, label: "Comprobante" },
  web: { icon: Globe, label: "Web" },
} as const;

export function Amount({ tx, className }: { tx: Pick<Tx, "kind" | "amount">; className?: string }) {
  return (
    <span className={cn("font-medium whitespace-nowrap tabular-nums", tx.kind === "income" && "text-primary", className)}>
      {tx.kind === "income" ? "+" : "−"}
      {formatCOP(tx.amount)}
    </span>
  );
}

/** Responsive list: rows on desktop, compact cards on mobile (HU-3.1). */
export function TransactionList({ transactions, today, actions = true }: { transactions: Tx[]; today: string; actions?: boolean }) {
  return (
    <ul className="divide-y" data-testid="transaction-list">
      {transactions.map((tx) => {
        const category = categoryById(tx.category_id);
        const source = SOURCE[tx.source];
        const SourceIcon = source.icon;
        return (
          <li key={tx.id} className="flex items-center gap-3 py-3">
            <span className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-full text-lg" aria-hidden>
              {category.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{tx.description}</p>
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <span>{formatShortDate(tx.occurred_on)}</span>
                <span aria-hidden>·</span>
                <span className="truncate">{category.name}</span>
                <span aria-hidden>·</span>
                <SourceIcon className="size-3.5 shrink-0" aria-label={source.label} />
              </p>
            </div>
            <Amount tx={tx} className="text-sm" />
            {actions && <TransactionActions transaction={tx} today={today} />}
          </li>
        );
      })}
    </ul>
  );
}
