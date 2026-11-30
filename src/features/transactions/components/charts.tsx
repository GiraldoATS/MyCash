"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatCOP, formatCompactCOP, formatShortDate } from "@/features/transactions/format";

/**
 * Colors from the dataviz reference palette (validated for CVD in light and dark):
 * income = slot 1 (blue), expense = slot 2 (orange). Category bars are one hue (magnitude),
 * with the category name as text — never 15 colors.
 */
const INCOME = { light: "#257de0", dark: "#338ced" };
const EXPENSE = { light: "#f47230", dark: "#e76624" };

const AXIS = { tickLine: false, axisLine: false, fontSize: 12 } as const;

export function DailyExpensesChart({ data }: { data: { day: number; date: string; amount: number }[] }) {
  const config = { amount: { label: "Gasto", theme: EXPENSE } } satisfies ChartConfig;
  return (
    <ChartContainer id="daily-expenses" config={config} className="aspect-auto h-56 w-full" aria-label="Gasto por día">
      <BarChart data={data} margin={{ left: 4, right: 4, top: 8 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="day" {...AXIS} interval="preserveStartEnd" minTickGap={12} />
        <YAxis {...AXIS} width={84} tickFormatter={formatCompactCOP} />
        <ChartTooltip
          cursor={{ fillOpacity: 0.4 }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => formatShortDate(String(payload?.[0]?.payload?.date ?? ""))}
              formatter={(value) => (
                <span className="font-medium tabular-nums">{formatCOP(Number(value))}</span>
              )}
            />
          }
        />
        <Bar dataKey="amount" fill="var(--color-amount)" radius={[4, 4, 0, 0]} maxBarSize={18} />
      </BarChart>
    </ChartContainer>
  );
}

export function TrendChart({ data }: { data: { label: string; income: number; expense: number }[] }) {
  const config = {
    income: { label: "Ingresos", theme: INCOME },
    expense: { label: "Gastos", theme: EXPENSE },
  } satisfies ChartConfig;
  return (
    <ChartContainer id="monthly-trend" config={config} className="aspect-auto h-64 w-full" aria-label="Ingresos y gastos de los últimos 6 meses">
      <BarChart data={data} margin={{ left: 4, right: 4, top: 8 }} barGap={2}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" {...AXIS} />
        <YAxis {...AXIS} width={84} tickFormatter={formatCompactCOP} />
        <ChartTooltip
          cursor={{ fillOpacity: 0.4 }}
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">{config[name as keyof typeof config]?.label}</span>
                  <span className="font-medium tabular-nums">{formatCOP(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        <Bar dataKey="expense" fill="var(--color-expense)" radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ChartContainer>
  );
}
