import { categorize, categoryById, type Kind } from "@/features/telegram/categories";
import { isOwnName } from "./own-transfer";
import type { ReceiptData } from "./types";

export type DraftInput = {
  kind: Kind;
  amount: number;
  date: string;
  dateGuessed: boolean;
  counterparty: string | null;
  bank: string | null;
  reference: string | null;
  description: string;
  categoryId: string;
  ownTransfer: boolean;
};

const BANK_NAMES: Record<string, string> = { bancolombia: "Bancolombia", nequi: "Nequi", daviplata: "Daviplata" };

export function bankLabel(bank: string | null): string | null {
  if (!bank) return null;
  return BANK_NAMES[bank.toLowerCase()] ?? bank.charAt(0).toUpperCase() + bank.slice(1);
}

/** Turns extracted data into what the user will confirm (spec 003 HU-1.2, HU-3). */
export function buildDraft(data: ReceiptData, profileName: string, today: string): DraftInput {
  const kind: Kind = data.direction === "in" ? "income" : "expense";
  const hint = [data.concept, data.counterparty].filter(Boolean).join(" ");
  let categoryId = categorize(hint, kind);
  if (kind === "income" && categoryId === "other_income") categoryId = "transfers_in";

  const who = data.counterparty ? (kind === "income" ? `De ${data.counterparty}` : `Para ${data.counterparty}`) : null;
  const description = (data.concept || who || `Comprobante ${bankLabel(data.bank) ?? ""}`.trim() || categoryById(categoryId).name).slice(0, 200);

  const validDate = data.date && data.date <= today && data.date >= "2000-01-01" ? data.date : null;

  return {
    kind,
    amount: data.amount,
    date: validDate ?? today,
    dateGuessed: !validDate,
    counterparty: data.counterparty,
    bank: data.bank?.toLowerCase() ?? null,
    reference: data.reference?.replace(/\s+/g, "") || null,
    description,
    categoryId,
    ownTransfer: kind === "expense" && isOwnName(profileName, data.counterparty),
  };
}
