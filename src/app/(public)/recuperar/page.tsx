import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RequestResetForm } from "@/features/auth/components/auth-forms";
import { ERROR_MESSAGES } from "@/lib/errors";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default async function RecoverPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { error } = await searchParams;
  return (
    <AuthCard
      title="Recuperar contraseña"
      description="Te enviaremos un enlace a tu correo. Vence en 1 hora."
      footer={
        <Link href="/login" className="text-primary font-medium">
          Volver a iniciar sesión
        </Link>
      }
    >
      <div className="grid gap-4">
        {error === "enlace" && (
          <Alert variant="destructive">
            <AlertDescription>{ERROR_MESSAGES.invalid_link}</AlertDescription>
          </Alert>
        )}
        <RequestResetForm />
      </div>
    </AuthCard>
  );
}
