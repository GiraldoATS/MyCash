"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/dal";
import { fail, ok, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { formToObject } from "@/features/auth/schemas";
import { transactionSchema } from "./schemas";

type State = ActionResult<unknown> | null;

const idSchema = z.uuid();

function refresh() {
  revalidatePath("/dashboard");
  revalidatePath("/movimientos");
}

/** HU-4.1 manual entry (source: web). */
export async function createTransactionAction(_prev: State, formData: FormData): Promise<State> {
  const user = await requireUser();
  const parsed = transactionSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("validation", z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);

  const supabase = await createClient();
  const { error } = await supabase.from("transactions").insert({
    user_id: user.id,
    kind: parsed.data.kind,
    amount: parsed.data.amount,
    occurred_on: parsed.data.occurredOn,
    description: parsed.data.description,
    category_id: parsed.data.categoryId,
    source: "web",
  });
  if (error) {
    console.error("create transaction", error.message);
    return fail("unexpected");
  }
  refresh();
  return ok(undefined, "Movimiento creado.");
}

/** HU-4.2 edit (RLS: only own rows match). */
export async function updateTransactionAction(_prev: State, formData: FormData): Promise<State> {
  await requireUser();
  const id = idSchema.safeParse(formData.get("id"));
  const parsed = transactionSchema.safeParse(formToObject(formData));
  if (!id.success) return fail("forbidden");
  if (!parsed.success) return fail("validation", z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .update({
      kind: parsed.data.kind,
      amount: parsed.data.amount,
      occurred_on: parsed.data.occurredOn,
      description: parsed.data.description,
      category_id: parsed.data.categoryId,
    })
    .eq("id", id.data)
    .select("id");
  if (error) {
    console.error("update transaction", error.message);
    return fail("unexpected");
  }
  if (!data?.length) return fail("forbidden");
  refresh();
  return ok(undefined, "Movimiento actualizado.");
}

/** HU-4.3 delete. */
export async function deleteTransactionAction(id: string): Promise<ActionResult> {
  await requireUser();
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return fail("forbidden");
  const supabase = await createClient();
  const { data, error } = await supabase.from("transactions").delete().eq("id", parsed.data).select("id");
  if (error) return fail("unexpected");
  if (!data?.length) return fail("forbidden");
  refresh();
  return ok(undefined, "Movimiento eliminado.");
}
