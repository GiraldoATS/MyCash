"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORIES } from "@/features/telegram/categories";

const ALL = "_all";

/** HU-3.2: filters live in the URL (shareable, survive reloads). */
export function TransactionFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v && v !== ALL) next.set(k, v);
      else next.delete(k);
    }
    next.delete("pagina");
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  // Debounced search.
  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    const timer = setTimeout(() => update({ q: q.trim() || null }), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to the typed text
  }, [q]);

  const kind = params.get("tipo") ?? ALL;
  const categories = CATEGORIES.filter((c) => kind === ALL || c.kind === kind);
  const hasFilters = params.has("tipo") || params.has("categoria") || params.has("q");

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center" aria-busy={pending}>
      <div className="relative flex-1">
        <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por descripción" className="h-9 pl-9" aria-label="Buscar" />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Select value={kind} onValueChange={(v) => update({ tipo: v, categoria: null })}>
          <SelectTrigger className="h-9 w-full sm:w-36" aria-label="Tipo">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos</SelectItem>
            <SelectItem value="expense">Gastos</SelectItem>
            <SelectItem value="income">Ingresos</SelectItem>
          </SelectContent>
        </Select>
        <Select value={params.get("categoria") ?? ALL} onValueChange={(v) => update({ categoria: v })}>
          <SelectTrigger className="h-9 w-full sm:w-48" aria-label="Categoría">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todas las categorías</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.emoji} {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setQ("");
            update({ tipo: null, categoria: null, q: null });
          }}
        >
          <X /> Limpiar
        </Button>
      )}
    </div>
  );
}
