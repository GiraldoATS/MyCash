import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { currentMonth, monthLabel, shiftMonth } from "@/features/transactions/month";

/** HU-2.1: ← noviembre 2026 → (never past the current month). */
export function MonthSwitcher({ month, basePath, params = {} }: { month: string; basePath: string; params?: Record<string, string | undefined> }) {
  const href = (m: string) => {
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) search.set(k, v);
    search.set("mes", m);
    return `${basePath}?${search.toString()}`;
  };
  const isCurrent = month >= currentMonth();
  return (
    <div className="bg-background flex items-center gap-1 rounded-lg border p-1" data-testid="month-switcher">
      <Button asChild variant="ghost" size="icon" aria-label="Mes anterior">
        <Link href={href(shiftMonth(month, -1))}>
          <ChevronLeft className="size-4" />
        </Link>
      </Button>
      <span className="min-w-36 text-center text-sm font-medium capitalize">{monthLabel(month)}</span>
      {isCurrent ? (
        <Button variant="ghost" size="icon" disabled aria-label="Mes siguiente">
          <ChevronRight className="size-4" />
        </Button>
      ) : (
        <Button asChild variant="ghost" size="icon" aria-label="Mes siguiente">
          <Link href={href(shiftMonth(month, 1))}>
            <ChevronRight className="size-4" />
          </Link>
        </Button>
      )}
    </div>
  );
}
