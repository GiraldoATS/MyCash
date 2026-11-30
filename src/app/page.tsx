import Link from "next/link";
import { Bot, LayoutDashboard, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: Bot,
    title: "Envía tus comprobantes",
    text: "Mándale al bot de Telegram la captura de tu pago de Bancolombia o Nequi y queda registrado.",
  },
  {
    icon: LayoutDashboard,
    title: "Mira a dónde va tu dinero",
    text: "Un dashboard con tus gastos, ingresos y presupuestos del mes.",
  },
  {
    icon: ShieldCheck,
    title: "Privado por diseño",
    text: "Solo con invitación. Tus datos son solo tuyos y no guardamos las imágenes.",
  },
];

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { cuenta } = await searchParams;
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        <Brand />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Button asChild variant="ghost">
            <Link href="/login">Iniciar sesión</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-12 px-4 py-12">
        {cuenta === "eliminada" && (
          <Alert>
            <AlertDescription>Tu cuenta y todos tus datos fueron eliminados.</AlertDescription>
          </Alert>
        )}
        <section className="grid gap-6 text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Ordena tu dinero sin escribir una sola cifra
          </h1>
          <p className="text-muted-foreground mx-auto max-w-2xl text-lg text-balance">
            MyCash lee tus comprobantes de pago desde Telegram y te muestra en qué gastas, cuánto ganas y cuánto
            te queda.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="h-11 px-6">
              <Link href="/registro">Tengo un código de invitación</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 px-6">
              <Link href="/login">Ya tengo cuenta</Link>
            </Button>
          </div>
        </section>
        <section className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="bg-card grid gap-2 rounded-xl border p-5">
              <Icon className="text-primary size-5" />
              <h2 className="font-medium">{title}</h2>
              <p className="text-muted-foreground text-sm">{text}</p>
            </div>
          ))}
        </section>
      </main>
      <footer className="text-muted-foreground mx-auto w-full max-w-5xl px-4 py-6 text-center text-sm">
        <Link href="/privacidad" className="hover:text-foreground">
          Política de privacidad
        </Link>
      </footer>
    </div>
  );
}
