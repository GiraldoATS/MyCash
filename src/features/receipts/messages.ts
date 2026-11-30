import { InlineKeyboard } from "grammy";
import { categoriesOf, categoryById } from "@/features/telegram/categories";
import { escapeHtml, formatCOP, formatDay } from "@/features/telegram/format";
import { bankLabel } from "./draft";
import type { Draft } from "./repository";

export const READING = "🔎 Leyendo tu comprobante…";
export const UNREADABLE = [
  "😕 No pude leer un comprobante en esa imagen.",
  "",
  "Intenta con una captura más nítida, o escríbelo como texto: <code>almuerzo 25.000</code>.",
].join("\n");
export const UNSUPPORTED_FILE =
  "📎 Puedo leer <b>capturas o fotos</b> de comprobantes (JPG, PNG o WebP, hasta 10 MB). Para otros casos, escribe el movimiento como texto.";
export const TOO_BIG = "📦 La imagen pesa más de 10 MB. Envía una captura más liviana.";
export const DRAFT_EXPIRED = "⌛ Este comprobante venció o ya se procesó. Envíalo de nuevo si lo necesitas.";

export function alreadySaved(occurredOn: string, today: string) {
  return `📌 Ya registraste este comprobante (${formatDay(occurredOn, today)}). No lo guardo de nuevo.`;
}

export function limitReached(reason: "day" | "month", perDay: number, perMonth: number) {
  const what = reason === "day" ? `los ${perDay} comprobantes de hoy` : `los ${perMonth} comprobantes de este mes`;
  return [
    `🚦 Ya usaste ${what}.`,
    "",
    "Puedes seguir registrando <b>escribiendo el movimiento</b> (sin límite), por ejemplo: <code>almuerzo 25.000</code>.",
  ].join("\n");
}

export function limitStatus(remainingToday: number, remainingMonth: number, perDay: number, perMonth: number) {
  return [
    "<b>🚦 Lectura de comprobantes</b>",
    `Hoy te quedan <b>${remainingToday}</b> de ${perDay}.`,
    `Este mes te quedan <b>${remainingMonth}</b> de ${perMonth}.`,
    "",
    "Escribir movimientos como texto no tiene límite.",
  ].join("\n");
}

export function draftMessage(draft: Draft, today: string) {
  const category = categoryById(draft.category_id);
  const bank = bankLabel(draft.bank);
  const who = draft.counterparty ? `👤 ${draft.kind === "income" ? "De" : "Para"}: ${escapeHtml(draft.counterparty)}` : null;
  const ref = [bank ? `🏦 ${escapeHtml(bank)}` : null, draft.reference ? `Ref. ${escapeHtml(draft.reference)}` : null]
    .filter(Boolean)
    .join(" · ");
  return [
    "🧾 <b>Revisa tu comprobante</b>",
    `${draft.kind === "income" ? "💰 Ingreso" : "💸 Gasto"} · <b>${formatCOP(draft.amount)}</b>`,
    `📅 ${formatDay(draft.occurred_on, today)}${draft.date_guessed ? " <i>(no vi la fecha, usé hoy)</i>" : ""}`,
    who,
    ref || null,
    `🏷️ ${category.emoji} ${category.name}`,
    "",
    "¿Lo guardo?",
  ]
    .filter((line) => line !== null)
    .join("\n");
}

export function draftKeyboard(draftId: string) {
  return new InlineKeyboard()
    .text("✅ Guardar", `rs:${draftId}`)
    .text("🏷️ Categoría", `rc:${draftId}`)
    .text("❌ Descartar", `rd:${draftId}`);
}

export function ownTransferMessage(draft: Draft) {
  const bank = bankLabel(draft.bank);
  return [
    "🔁 <b>¿Movimiento entre tus cuentas?</b>",
    `${formatCOP(draft.amount)} para ${escapeHtml(draft.counterparty ?? "")}${bank ? ` (${escapeHtml(bank)})` : ""}.`,
    "",
    "Si pasaste dinero de una cuenta tuya a otra, no es un gasto y no lo registro.",
  ].join("\n");
}

export function ownTransferKeyboard(draftId: string) {
  return new InlineKeyboard()
    .text("🔁 Es entre mis cuentas", `ro:${draftId}`)
    .row()
    .text("💸 Es un gasto", `rg:${draftId}`);
}

export function draftCategoryKeyboard(draft: Draft) {
  const keyboard = new InlineKeyboard();
  categoriesOf(draft.kind).forEach((c, i) => {
    keyboard.text(`${c.id === draft.category_id ? "✓ " : ""}${c.emoji} ${c.name}`, `rk:${draft.id}:${c.id}`);
    if (i % 2 === 1) keyboard.row();
  });
  return keyboard.row().text("⬅️ Volver", `rb:${draft.id}`);
}
