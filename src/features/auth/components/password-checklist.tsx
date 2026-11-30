"use client";

import { Check, X } from "lucide-react";
import { checkPassword } from "@/features/auth/password-policy";
import { cn } from "@/lib/utils";

/** Live feedback for RF-006 (HU-1.5): shows what is missing before submitting. */
export function PasswordChecklist({ password }: { password: string }) {
  const { results } = checkPassword(password);
  const visible = results.filter((r) => r.id !== "max" || !r.passed);

  return (
    <ul className="grid gap-1 text-xs" aria-live="polite">
      {visible.map((rule) => (
        <li
          key={rule.id}
          className={cn(
            "flex items-center gap-1.5",
            rule.passed ? "text-primary" : "text-muted-foreground",
          )}
        >
          {rule.passed ? <Check className="size-3.5" /> : <X className="size-3.5" />}
          {rule.label}
        </li>
      ))}
    </ul>
  );
}
