"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, House, LogOut, Settings, Ticket, type LucideIcon } from "lucide-react";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/features/auth/actions";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon; adminOnly?: boolean };

const ITEMS: Item[] = [
  { href: "/dashboard", label: "Inicio", icon: House },
  { href: "/movimientos", label: "Movimientos", icon: ArrowLeftRight },
  { href: "/cuenta", label: "Mi cuenta", icon: Settings },
  { href: "/admin/invitaciones", label: "Invitaciones", icon: Ticket, adminOnly: true },
];

function useItems(isAdmin: boolean) {
  const pathname = usePathname();
  return ITEMS.filter((i) => !i.adminOnly || isAdmin).map((i) => ({
    ...i,
    active: pathname === i.href || pathname.startsWith(`${i.href}/`),
  }));
}

/** HU-1.1: fixed sidebar on desktop. */
export function Sidebar({ fullName, email, isAdmin }: { fullName: string; email: string; isAdmin: boolean }) {
  const items = useItems(isAdmin);
  const initials = fullName.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
  return (
    <aside className="bg-sidebar text-sidebar-foreground fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r md:flex">
      <div className="flex h-16 items-center px-5">
        <Brand href="/dashboard" />
      </div>
      <nav className="grid gap-1 px-3 py-2" aria-label="Principal">
        {items.map(({ href, label, icon: Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            )}
          >
            <Icon className={cn("size-4", active && "text-primary")} />
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto flex min-w-0 flex-col gap-2 border-t p-3">
        <div className="flex min-w-0 items-center gap-3 px-2 py-1">
          <span className="bg-primary/15 text-primary flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
            {initials || "?"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{fullName}</p>
            <p className="text-muted-foreground truncate text-xs">{email}</p>
          </div>
          <ThemeToggle />
        </div>
        <form action={logoutAction}>
          <Button type="submit" variant="ghost" className="text-muted-foreground w-full justify-start gap-3">
            <LogOut className="size-4" /> Cerrar sesión
          </Button>
        </form>
      </div>
    </aside>
  );
}

/** HU-1.2: top bar + bottom navigation on mobile. */
export function MobileNav({ isAdmin }: { isAdmin: boolean }) {
  const items = useItems(isAdmin);
  return (
    <>
      <header className="bg-background/85 sticky top-0 z-30 flex h-14 items-center justify-between border-b px-4 backdrop-blur md:hidden">
        <Brand href="/dashboard" />
        <div className="flex items-center">
          <ThemeToggle />
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="icon" aria-label="Cerrar sesión">
              <LogOut className="size-4" />
            </Button>
          </form>
        </div>
      </header>
      <nav
        aria-label="Principal"
        className="bg-background/95 fixed inset-x-0 bottom-0 z-30 grid border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map(({ href, label, icon: Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-col items-center gap-1 py-2 text-[11px] font-medium",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
