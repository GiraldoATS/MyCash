"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { dbErrorCode, fail, ok, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { generateInvitationCode } from "./code";

const createSchema = z.object({
  note: z.string().trim().max(60, { error: "Máximo 60 caracteres." }).optional(),
});

const revokeSchema = z.object({ id: z.uuid() });

const UNIQUE_VIOLATION = "23505";

// HU-4 ----------------------------------------------------------------------
export async function createInvitationAction(
  _prev: ActionResult<{ code: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ code: string }>> {
  await requireAdmin();
  const parsed = createSchema.safeParse({ note: formData.get("note") ?? undefined });
  if (!parsed.success) {
    return fail("validation", z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
  }

  const supabase = await createClient();
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateInvitationCode();
    const { error } = await supabase.rpc("create_invitation", {
      p_code: code,
      p_note: parsed.data.note || null,
    });
    if (!error) {
      revalidatePath("/admin/invitaciones");
      return ok({ code }, "Código generado.");
    }
    if (error.code !== UNIQUE_VIOLATION) return fail(dbErrorCode(error));
  }
  return fail("unexpected");
}

export async function revokeInvitationAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = revokeSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return fail("validation");

  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_invitation", { p_id: parsed.data.id });
  if (error) return fail(dbErrorCode(error));
  revalidatePath("/admin/invitaciones");
  return ok(undefined, "Código revocado.");
}
