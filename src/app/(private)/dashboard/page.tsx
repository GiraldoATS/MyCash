import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, PiggyBank, Scale } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { todayInBogota } from "@/features/telegram/dates";
import { TelegramLinkCard } from "@/features/telegram/components/telegram-link-card";
import { getTelegramLink } from "@/features/telegram/queries";
import { CategoryBreakdown } from "@/features/transactions/components/category-breakdown";
import { DailyExpensesChart, TrendChart } from "@/features/transactions/components/charts";
import { MonthSwitcher } from "@/features/transactions/components/month-switcher";
import { StatCard } from "@/features/transactions/components/stat-card";
import { NewTransactionButton } from "@/features/transactions/components/transaction-form";
import { TransactionList } from "@/features/transactions/components/transaction-list";
import { formatCOP, formatPercent } from "@/features/transactions/format";
import { lastMonths, monthBounds, monthLabel, parseMonth, shiftMonth } from "@/features/transactions/month";
import { getRecentTransactions, getTransactionsBetween } from "@/features/transactions/queries";
import { dailyExpenses, expensesByCategory, monthlyTrend, totalsOf, variation } from "@/features/transactions/summary";
import { requireUser } from "@/lib/auth/dal";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Inicio" };

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-muted-foreground flex h-40 items-center justify-center text-center text-sm">{children}</p>;
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const month = parseMonth(params.mes);
  const months = lastMonths(month, 6);
  const today = todayInBogota();

  // One query covers the 6-month trend, the selected month and the previous one.
  const [rangeTxs, recent, telegram] = await Promise.all([
    getTransactionsBetween(monthBounds(months[0]).from, monthBounds(month).to),
    getRecentTransactions(5),
    getTelegramLink(user.id),
  ]);
  const monthTxs = rangeTxs.filter((t) => t.occurred_on.startsWith(month));
  const prev = totalsOf(rangeTxs.filter((t) => t.occurred_on.startsWith(shiftMonth(month, -1))));
  const totals = totalsOf(monthTxs);
  const change = variation(totals.expense, prev.expense);
  const slices = expensesByCategory(monthTxs);
  const daily = dailyExpenses(monthTxs, month);
  const trend = monthlyTrend(rangeTxs, months);
  const firstName = user.fullName.split(/\s+/)[0];

  return (
    <>
      {params.bienvenida && (
        <Alert className="mb-6">
          <AlertDescription>¡Bienvenido a MyCash! Tu cuenta quedó lista.</AlertDescription>
        </Alert>
      )}
      {params.clave && (
        <Alert className="mb-6">
          <AlertDescription>Tu contraseña fue actualizada.</AlertDescription>
        </Alert>
      )}
      <PageHeader
        title={`Hola, ${firstName}`}
        description={`Así va tu dinero en ${monthLabel(month)}.`}
        actions={
          <>
            <MonthSwitcher month={month} basePath="/dashboard" />
            <NewTransactionButton today={today} />
          </>
        }
      />

      {!telegram.linked && (
        <div className="mb-6">
          <TelegramLinkCard initial={telegram} botUsername={publicEnv.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME} />
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Resumen del mes">
        <StatCard label="Ingresos" value={formatCOP(totals.income)} icon={ArrowUpRight} testId="stat-income" />
        <StatCard
          label="Gastos"
          value={formatCOP(totals.expense)}
          icon={ArrowDownRight}
          testId="stat-expense"
          hint={
            change === null
              ? "Sin datos del mes anterior"
              : `${change > 0 ? "▲" : change < 0 ? "▼" : "="} ${formatPercent(Math.abs(change))} vs. mes anterior`
          }
        />
        <StatCard
          label="Balance"
          value={formatCOP(totals.balance)}
          icon={Scale}
          tone={totals.balance < 0 ? "negative" : totals.balance > 0 ? "positive" : "default"}
          testId="stat-balance"
        />
        <StatCard
          label="Tasa de ahorro"
          value={formatPercent(totals.savingsRate)}
          icon={PiggyBank}
          hint={totals.savingsRate === null ? "Registra tus ingresos para verla" : "Balance ÷ ingresos"}
          testId="stat-savings"
        />
      </section>

      <section className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Gasto por día</CardTitle>
            <CardDescription>Cuánto gastaste cada día del mes.</CardDescription>
          </CardHeader>
          <CardContent>
            {totals.expense > 0 ? <DailyExpensesChart data={daily} /> : <Empty>Aún no hay gastos este mes.</Empty>}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Gastos por categoría</CardTitle>
            <CardDescription>En qué se fue tu dinero.</CardDescription>
          </CardHeader>
          <CardContent>
            {slices.length ? <CategoryBreakdown slices={slices} /> : <Empty>Sin gastos para mostrar.</Empty>}
          </CardContent>
        </Card>
      </section>

      <section className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Últimos 6 meses</CardTitle>
            <CardDescription>Ingresos frente a gastos.</CardDescription>
          </CardHeader>
          <CardContent>
            {trend.some((m) => m.income || m.expense) ? <TrendChart data={trend} /> : <Empty>Todavía no hay historial.</Empty>}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div className="grid gap-1.5">
              <CardTitle>Últimos movimientos</CardTitle>
              <CardDescription>Lo más reciente que registraste.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {recent.length ? (
              <>
                <TransactionList transactions={recent} today={today} actions={false} />
                <Button asChild variant="outline" className="mt-3 w-full">
                  <Link href="/movimientos">Ver todos los movimientos</Link>
                </Button>
              </>
            ) : (
              <Empty>
                Envíale un mensaje al bot como “almuerzo 25.000”, la captura de un comprobante, o crea uno con “Nuevo
                movimiento”.
              </Empty>
            )}
          </CardContent>
        </Card>
      </section>
    </>
  );
}
