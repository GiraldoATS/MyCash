import { formatCOP, formatPercent } from "@/features/transactions/format";
import type { CategorySlice } from "@/features/transactions/summary";

/**
 * Expenses by category as labeled horizontal bars (magnitude, one hue).
 * Plain HTML so every value is visible without hovering (accessible and print-friendly).
 */
export function CategoryBreakdown({ slices }: { slices: CategorySlice[] }) {
  const max = Math.max(...slices.map((s) => s.amount), 1);
  return (
    <ul className="grid gap-3.5" aria-label="Gastos por categoría">
      {slices.map((slice) => (
        <li key={slice.id} className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">
              <span aria-hidden>{slice.emoji}</span> {slice.name}
            </span>
            <span className="shrink-0 tabular-nums">
              <span className="font-medium">{formatCOP(slice.amount)}</span>
              <span className="text-muted-foreground ml-2 text-xs">{formatPercent(slice.share)}</span>
            </span>
          </div>
          <div className="bg-muted h-2 overflow-hidden rounded-full">
            <div
              className="h-full rounded-full bg-[#f47230] dark:bg-[#e76624]"
              style={{ width: `${Math.max((slice.amount / max) * 100, 2)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
