import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LoginForm } from "@/features/auth/components/auth-forms";
import { safeRedirectPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Iniciar sesión" };

const NOTICES: Record<string, string> = {
  inactividad: "Tu sesión se cerró después de 30 días sin uso. Vuelve a iniciar sesión.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { next, motivo, registro } = await searchParams;
  const notice = motivo ? NOTICES[motivo] : registro === "ok" ? "Tu cuenta fue creada. Inicia sesión." : undefined;
  return (
    <AuthCard
      title="Iniciar sesión"
      description="Entra con tu correo y contraseña."
      footer={
        <span>
          ¿Tienes un código de invitación?{" "}
          <Link href="/registro" className="text-primary font-medium">
            Crea tu cuenta
          </Link>
        </span>
      }
    >
      <div className="grid gap-4">
        {notice && (
          <Alert>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}
        <LoginForm next={next ? safeRedirectPath(next) : undefined} />
      </div>
    </AuthCard>
  );
}
