import { z } from "zod";
import { CATEGORIES } from "@/features/telegram/categories";
import { MAX_AMOUNT } from "@/features/telegram/parse-entry";
import { parseLooseAmount } from "@/features/receipts/types";

const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [string, ...string[]];

/** RF-002: same rules as the bot. Amount accepts "25000", "25.000" or "$ 25.000". */
export const transactionSchema = z
  .object({
    kind: z.enum(["expense", "income"], { error: "Elige gasto o ingreso." }),
    amount: z.string().transform((value, ctx) => {
      const n = parseLooseAmount(value);
      if (n === null || n < 1 || n > MAX_AMOUNT) {
        ctx.addIssue({ code: "custom", message: "Escribe un monto entre $1 y $999.999.999." });
        return z.NEVER;
      }
      return Math.round(n);
    }),
    occurredOn: z.iso.date({ error: "Elige una fecha válida." }),
    description: z.string().trim().min(1, { error: "Escribe una descripción." }).max(200, { error: "Máximo 200 caracteres." }),
    categoryId: z.enum(CATEGORY_IDS, { error: "Elige una categoría." }),
  })
  .refine((v) => CATEGORIES.find((c) => c.id === v.categoryId)?.kind === v.kind, {
    error: "La categoría no corresponde al tipo.",
    path: ["categoryId"],
  });

export type TransactionInput = z.infer<typeof transactionSchema>;

export const filtersSchema = z.object({
  mes: z.string().optional(),
  tipo: z.enum(["expense", "income"]).optional().catch(undefined),
  categoria: z.enum(CATEGORY_IDS).optional().catch(undefined),
  q: z.string().trim().max(80).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(10_000).optional().catch(undefined),
});
