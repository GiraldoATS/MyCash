import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { RegisterForm } from "@/features/auth/components/auth-forms";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { codigo } = await searchParams;
  return (
    <AuthCard
      title="Crear cuenta"
      description="MyCash funciona solo con invitación. Escribe el código que te compartieron."
      footer={
        <span>
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="text-primary font-medium">
            Inicia sesión
          </Link>
        </span>
      }
    >
      <RegisterForm initialCode={codigo?.slice(0, 20)} />
    </AuthCard>
  );
}
