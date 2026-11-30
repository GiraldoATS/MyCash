import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** A headline number is a stat tile, not a chart (dataviz: choosing a form). */
export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = "default",
  testId,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  hint?: React.ReactNode;
  tone?: "default" | "positive" | "negative";
  testId?: string;
}) {
  return (
    <Card className="gap-2 p-4 sm:p-5" data-testid={testId}>
      <div className="text-muted-foreground flex items-center justify-between text-sm">
        <span>{label}</span>
        <Icon className="size-4" aria-hidden />
      </div>
      <p
        className={cn(
          "text-xl font-semibold tracking-tight tabular-nums sm:text-2xl",
          tone === "positive" && "text-primary",
          tone === "negative" && "text-destructive",
        )}
      >
        {value}
      </p>
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
    </Card>
  );
}
