"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Copy, ExternalLink, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  createTelegramLinkAction,
  getTelegramLinkStatusAction,
  unlinkTelegramAction,
} from "@/features/telegram/actions";
import type { TelegramLinkStatus } from "@/features/telegram/queries";

const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeZone: "America/Bogota" });

/** Fallback when Telegram opens an existing chat without sending the deep-link payload. */
const startCommand = (url: string) => `/start ${new URL(url).searchParams.get("start") ?? ""}`;

export function TelegramLinkCard({ initial, botUsername }: { initial: TelegramLinkStatus; botUsername?: string }) {
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const [link, setLink] = useState<{ url: string; expiresAt: string } | null>(null);
  const [pending, startTransition] = useTransition();

  // HU-1.2: while a link is pending, poll until the bot confirms (max 10 min).
  useEffect(() => {
    if (!link || status.linked) return;
    const timer = setInterval(async () => {
      if (Date.now() > new Date(link.expiresAt).getTime()) {
        setLink(null);
        return;
      }
      const next = await getTelegramLinkStatusAction();
      if (next.linked) {
        setStatus(next);
        setLink(null);
        toast.success("¡Telegram vinculado!");
        router.refresh();
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [link, status.linked, router]);

  const generate = () =>
    startTransition(async () => {
      const result = await createTelegramLinkAction();
      if (result.ok) setLink(result.data);
      else toast.error(result.message);
    });

  const unlink = () =>
    startTransition(async () => {
      const result = await unlinkTelegramAction();
      if (result.ok) {
        setStatus({ linked: false });
        toast.success(result.message ?? "Telegram desvinculado.");
      } else toast.error(result.message);
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Send className="text-primary size-4" /> Telegram
        </CardTitle>
        <CardDescription>
          {status.linked
            ? "Envía tus gastos e ingresos al bot y quedan registrados aquí."
            : `Conecta ${botUsername ? `@${botUsername}` : "el bot"} para registrar movimientos escribiéndole.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {status.linked ? (
          <>
            <p className="flex items-center gap-2 text-sm" data-testid="telegram-status">
              <CheckCircle2 className="text-primary size-4" />
              Vinculado{status.username ? ` como @${status.username}` : ""} desde {dateFormat.format(new Date(status.linkedAt))}
            </p>
            <div className="flex flex-wrap gap-2">
              {botUsername && (
                <Button asChild variant="outline">
                  <a href={`https://t.me/${botUsername}`} target="_blank" rel="noreferrer">
                    Abrir el bot <ExternalLink />
                  </a>
                </Button>
              )}
              <Button variant="ghost" onClick={unlink} disabled={pending}>
                Desvincular
              </Button>
            </div>
          </>
        ) : link ? (
          <div className="grid gap-3">
            <Button asChild size="lg" className="h-10 sm:w-fit">
              <a href={link.url} target="_blank" rel="noreferrer" data-testid="telegram-deep-link">
                <Send /> Abrir en Telegram
              </a>
            </Button>
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" /> Pulsa <b>Iniciar</b> en el bot. Esta página se actualizará sola.
              El enlace vence en 10 minutos.
            </p>
            <div className="bg-muted/50 grid gap-2 rounded-lg border p-3 text-sm">
              <p>
                ¿Ya tenías el chat abierto y no pasó nada? Copia este mensaje y envíaselo al bot:
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="bg-background rounded px-2 py-1 font-mono text-xs break-all" data-testid="telegram-start-command">
                  {startCommand(link.url)}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await navigator.clipboard.writeText(startCommand(link.url));
                    toast.success("Copiado. Pégalo en el chat del bot.");
                  }}
                >
                  <Copy /> Copiar
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <Button onClick={generate} disabled={pending || !botUsername} className="sm:w-fit">
            {pending && <Loader2 className="animate-spin" />} Vincular Telegram
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
