import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { todayInBogota } from "@/features/telegram/dates";
import { TransactionFilters } from "@/features/transactions/components/filters";
import { MonthSwitcher } from "@/features/transactions/components/month-switcher";
import { NewTransactionButton } from "@/features/transactions/components/transaction-form";
import { TransactionList } from "@/features/transactions/components/transaction-list";
import { formatCOP } from "@/features/transactions/format";
import { parseMonth } from "@/features/transactions/month";
import { listTransactions } from "@/features/transactions/queries";
import { filtersSchema } from "@/features/transactions/schemas";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Movimientos" };

export default async function MovementsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser();
  const raw = await searchParams;
  const params = filtersSchema.parse(raw);
  const month = parseMonth(params.mes);
  const today = todayInBogota();
  const result = await listTransactions({ month, kind: params.tipo, categoryId: params.categoria, q: params.q }, params.pagina ?? 1);

  const query = (extra: Record<string, string | number | undefined>) => {
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries({ mes: month, tipo: params.tipo, categoria: params.categoria, q: params.q, ...extra })) {
      if (v !== undefined && v !== "") search.set(k, String(v));
    }
    return search.toString();
  };

  return (
    <>
      <PageHeader
        title="Movimientos"
        description="Todo lo que registraste, para buscar, corregir y exportar."
        actions={
          <>
            <MonthSwitcher month={month} basePath="/movimientos" params={{ tipo: params.tipo, categoria: params.categoria, q: params.q }} />
            <Button asChild variant="outline">
              <a href={`/movimientos/exportar?${query({})}`} download>
                <Download /> CSV
              </a>
            </Button>
            <NewTransactionButton today={today} />
          </>
        }
      />

      <Card>
        <CardContent className="grid gap-4">
          <TransactionFilters />

          <dl className="bg-muted/50 grid grid-cols-3 gap-2 rounded-lg p-3 text-center text-sm" data-testid="filter-totals">
            <div>
              <dt className="text-muted-foreground text-xs">Ingresos</dt>
              <dd className="font-semibold tabular-nums">{formatCOP(result.totals.income)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Gastos</dt>
              <dd className="font-semibold tabular-nums">{formatCOP(result.totals.expense)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Balance</dt>
              <dd className="font-semibold tabular-nums">{formatCOP(result.totals.balance)}</dd>
            </div>
          </dl>

          {result.rows.length ? (
            <TransactionList transactions={result.rows} today={today} />
          ) : (
            <p className="text-muted-foreground py-12 text-center text-sm">No hay movimientos con estos filtros.</p>
          )}

          {result.pages > 1 && (
            <nav className="flex items-center justify-between text-sm" aria-label="Paginación">
              <span className="text-muted-foreground">
                Página {result.page} de {result.pages} · {result.total} movimientos
              </span>
              <div className="flex gap-2">
                <Button asChild variant="outline" size="sm" aria-disabled={result.page <= 1} className={result.page <= 1 ? "pointer-events-none opacity-50" : ""}>
                  <Link href={`/movimientos?${query({ pagina: result.page - 1 })}`}>Anterior</Link>
                </Button>
                <Button asChild variant="outline" size="sm" aria-disabled={result.page >= result.pages} className={result.page >= result.pages ? "pointer-events-none opacity-50" : ""}>
                  <Link href={`/movimientos?${query({ pagina: result.page + 1 })}`}>Siguiente</Link>
                </Button>
              </div>
            </nav>
          )}
        </CardContent>
      </Card>
    </>
  );
}
