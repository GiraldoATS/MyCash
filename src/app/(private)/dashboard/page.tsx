import type { Metadata } from "next";
import { LayoutDashboard, PiggyBank } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TelegramLinkCard } from "@/features/telegram/components/telegram-link-card";
import { getTelegramLink } from "@/features/telegram/queries";
import { requireUser } from "@/lib/auth/dal";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Inicio" };

const NEXT_STEPS = [
  { icon: LayoutDashboard, title: "Tus movimientos", text: "Aquí verás tus gastos e ingresos del mes." },
  { icon: PiggyBank, title: "Presupuestos y metas", text: "Organiza tu dinero con el método 50/30/20." },
];

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const firstName = user.fullName.split(/\s+/)[0];
  const telegram = await getTelegramLink(user.id);

  return (
    <div className="grid gap-8">
      {params.bienvenida && (
        <Alert>
          <AlertDescription>¡Bienvenido a MyCash! Tu cuenta quedó lista.</AlertDescription>
        </Alert>
      )}
      {params.clave && (
        <Alert>
          <AlertDescription>Tu contraseña fue actualizada.</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Hola, {firstName} 👋</h1>
        <p className="text-muted-foreground">Registra tus movimientos desde Telegram.</p>
      </div>
      <TelegramLinkCard initial={telegram} botUsername={publicEnv.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME} />
      <div className="grid gap-4 sm:grid-cols-2">
        {NEXT_STEPS.map(({ icon: Icon, title, text }) => (
          <Card key={title}>
            <CardHeader>
              <Icon className="text-primary mb-2 size-5" />
              <CardTitle className="text-base">{title}</CardTitle>
              <CardDescription>{text}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
}
