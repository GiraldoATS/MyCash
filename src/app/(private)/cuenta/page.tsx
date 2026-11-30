import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChangePasswordForm, DeleteAccountDialog, ProfileForm } from "@/features/auth/components/account-forms";
import { TelegramLinkCard } from "@/features/telegram/components/telegram-link-card";
import { getTelegramLink } from "@/features/telegram/queries";
import { requireUser } from "@/lib/auth/dal";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function AccountPage() {
  const user = await requireUser();
  const telegram = await getTelegramLink(user.id);
  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Mi cuenta</h1>
      <Card>
        <CardHeader>
          <CardTitle>Perfil</CardTitle>
        </CardHeader>
        <CardContent>
          <ProfileForm fullName={user.fullName} email={user.email} />
        </CardContent>
      </Card>
      <TelegramLinkCard initial={telegram} botUsername={publicEnv.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME} />
      <Card>
        <CardHeader>
          <CardTitle>Contraseña</CardTitle>
          <CardDescription>Necesitas tu contraseña actual para cambiarla.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>Eliminar cuenta</CardTitle>
          <CardDescription>Borra tu cuenta y todos tus datos de forma permanente.</CardDescription>
        </CardHeader>
        <CardContent>
          <DeleteAccountDialog />
        </CardContent>
      </Card>
    </div>
  );
}
