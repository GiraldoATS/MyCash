import Link from "next/link";
import { Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

export function Brand({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 font-semibold tracking-tight", className)}>
      <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg">
        <Wallet className="size-4" />
      </span>
      <span className="text-lg">MyCash</span>
    </Link>
  );
}
