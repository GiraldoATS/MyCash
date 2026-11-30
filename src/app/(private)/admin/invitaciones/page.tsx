import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateInvitationForm, InvitationsTable } from "@/features/invitations/components/invitations-admin";
import { getSeatsSummary, listInvitations } from "@/features/invitations/queries";
import { requireAdmin } from "@/lib/auth/dal";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Invitaciones" };

export default async function InvitationsPage() {
  await requireAdmin();
  const [invitations, seats] = await Promise.all([listInvitations(), getSeatsSummary()]);
  const free = Math.max(seats.max_users - seats.registered - seats.pending, 0);

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Invitaciones</h1>
        <p className="text-muted-foreground">Genera códigos para que otras personas creen su cuenta.</p>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Usuarios registrados", value: seats.registered },
          { label: "Códigos disponibles", value: seats.pending },
          { label: "Cupos libres", value: free },
        ].map((stat) => (
          <Card key={stat.label} className="gap-1 py-4">
            <CardHeader className="px-4">
              <CardDescription>{stat.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {stat.value}
                {stat.label === "Usuarios registrados" && (
                  <span className="text-muted-foreground text-sm font-normal"> / {seats.max_users}</span>
                )}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Nuevo código</CardTitle>
          <CardDescription>
            {free > 0
              ? "Cada código sirve para una sola persona y vence en 7 días."
              : "No hay cupos libres. Revoca un código disponible o espera a que venza."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateInvitationForm siteUrl={publicEnv.NEXT_PUBLIC_SITE_URL} disabled={free === 0} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Códigos generados</CardTitle>
        </CardHeader>
        <CardContent>
          <InvitationsTable invitations={invitations} />
        </CardContent>
      </Card>
    </div>
  );
}
