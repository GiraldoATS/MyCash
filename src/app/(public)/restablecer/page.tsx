import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { ResetPasswordForm } from "@/features/auth/components/auth-forms";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nueva contraseña" };

export default async function ResetPage() {
  // Only reachable with the session created by the recovery link.
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/recuperar?error=enlace");

  return (
    <AuthCard title="Crea una nueva contraseña" description={`Para la cuenta ${data.user.email ?? ""}`}>
      <ResetPasswordForm />
    </AuthCard>
  );
}
