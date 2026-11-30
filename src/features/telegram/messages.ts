import { InlineKeyboard } from "grammy";
import { categoriesOf, categoryById } from "./categories";
import { escapeHtml, formatCOP, formatDay, monthName } from "./format";
import type { Transaction } from "./repository";

export const HELP = [
  "<b>¿Cómo registro un movimiento?</b>",
  "Escríbelo como se lo dirías a alguien:",
  "• <code>almuerzo 25.000</code>",
  "• <code>gasté 18 mil en uber</code>",
  "• <code>taxi 12k ayer</code>",
  "• <code>+2.500.000 salario</code>  (el <b>+</b> lo marca como ingreso)",
  "• <code>me pagaron 1,3 millones</code>",
  "",
  "📷 También puedes enviarme la <b>captura de tu comprobante</b> de Bancolombia o Nequi.",
  "",
  "<b>Comandos</b>",
  "/hoy: movimientos de hoy",
  "/mes: resumen del mes",
  "/ultimos: últimos 5 movimientos",
  "/deshacer: borra tu último registro",
  "/limite: comprobantes que te quedan hoy",
  "/desvincular: desconecta este Telegram",
  "/ayuda: este mensaje",
].join("\n");

export const unlinkedMessage = (siteUrl: string) =>
  [
    "👋 Hola, soy el bot de <b>MyCash</b>.",
    "",
    "MyCash funciona solo con invitación. Para usarme:",
    `1. Crea tu cuenta en ${siteUrl}/registro con el código que te compartieron.`,
    "2. En la web, pulsa <b>Vincular Telegram</b>.",
    "",
    "No guardé nada de lo que me enviaste.",
  ].join("\n");

export const NO_AMOUNT = [
  "🤔 No encontré un monto en tu mensaje.",
  "",
  "Prueba así: <code>almuerzo 25.000</code> o <code>+2.500.000 salario</code>.",
  "Escribe /ayuda para ver más ejemplos.",
].join("\n");

export const OUT_OF_RANGE = "⚠️ El monto debe estar entre $1 y $999.999.999.";
export const ONLY_TEXT = "🤖 Entiendo mensajes de texto (ej. <code>almuerzo 25.000</code>) y capturas de comprobantes. Ese tipo de mensaje no lo puedo procesar.";
export const TX_GONE = "Este movimiento ya no existe.";
export const SLOW_DOWN = "⏳ Vas muy rápido. Espera un minuto y vuelve a intentarlo.";
export const ERROR = "😕 Algo salió mal. Inténtalo de nuevo en un momento.";

export function txSummary(tx: Transaction, today: string, header?: string) {
  const category = categoryById(tx.category_id);
  const title = header ?? (tx.kind === "income" ? "✅ <b>Ingreso registrado</b>" : "✅ <b>Gasto registrado</b>");
  return [
    title,
    `${category.emoji} ${category.name} · <b>${formatCOP(tx.amount)}</b>`,
    `📝 ${escapeHtml(tx.description)}`,
    `📅 ${formatDay(tx.occurred_on, today)}`,
  ].join("\n");
}

export function txKeyboard(txId: string) {
  return new InlineKeyboard().text("🏷️ Cambiar categoría", `c:${txId}`).text("🗑️ Eliminar", `d:${txId}`);
}

export function categoryKeyboard(tx: Transaction) {
  const keyboard = new InlineKeyboard();
  categoriesOf(tx.kind).forEach((category, index) => {
    const label = category.id === tx.category_id ? `✓ ${category.emoji} ${category.name}` : `${category.emoji} ${category.name}`;
    keyboard.text(label, `s:${tx.id}:${category.id}`);
    if (index % 2 === 1) keyboard.row();
  });
  return keyboard.row().text("⬅️ Volver", `b:${tx.id}`);
}

export function txLine(tx: Transaction, today?: string) {
  const category = categoryById(tx.category_id);
  const sign = tx.kind === "income" ? "+" : "";
  const when = today ? ` · ${formatDay(tx.occurred_on, today)}` : "";
  return `${category.emoji} ${escapeHtml(tx.description)}: <b>${sign}${formatCOP(tx.amount)}</b>${when}`;
}

export function totals(txs: Transaction[]) {
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    if (tx.kind === "income") income += tx.amount;
    else expense += tx.amount;
  }
  return { income, expense, balance: income - expense };
}

export function todayMessage(txs: Transaction[]) {
  if (txs.length === 0) return "📭 Hoy no has registrado movimientos.";
  const t = totals(txs);
  return [
    "<b>📅 Hoy</b>",
    ...txs.map((tx) => `• ${txLine(tx)}`),
    "",
    `Gastos: <b>${formatCOP(t.expense)}</b>`,
    t.income ? `Ingresos: <b>${formatCOP(t.income)}</b>` : null,
  ]
    .filter((line) => line !== null)
    .join("\n");
}

export function monthMessage(txs: Transaction[], today: string) {
  const name = monthName(today);
  const title = `<b>📊 ${name.charAt(0).toUpperCase() + name.slice(1)}</b>`;
  if (txs.length === 0) return `${title}\nAún no tienes movimientos este mes.`;
  const t = totals(txs);
  const byCategory = new Map<string, number>();
  for (const tx of txs.filter((x) => x.kind === "expense")) {
    byCategory.set(tx.category_id, (byCategory.get(tx.category_id) ?? 0) + tx.amount);
  }
  const top = [...byCategory.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  return [
    title,
    `💰 Ingresos: <b>${formatCOP(t.income)}</b>`,
    `💸 Gastos: <b>${formatCOP(t.expense)}</b>`,
    `${t.balance >= 0 ? "🟢" : "🔴"} Balance: <b>${formatCOP(t.balance)}</b>`,
    ...(top.length
      ? ["", "<b>Top gastos</b>", ...top.map(([id, amount], i) => {
          const c = categoryById(id);
          return `${i + 1}. ${c.emoji} ${c.name}: ${formatCOP(amount)}`;
        })]
      : []),
  ].join("\n");
}

export function latestMessage(txs: Transaction[], today: string) {
  if (txs.length === 0) return "📭 Aún no tienes movimientos.";
  return ["<b>🧾 Últimos movimientos</b>", ...txs.map((tx) => `• ${txLine(tx, today)}`)].join("\n");
}
