import type { PositionFitLevel } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const LABELS: Record<PositionFitLevel, string> = {
  ideal: "Ideal",
  ok: "Ok",
  mismatch: "Fora da posição",
  unknown: "Sem cadastro",
};

export function FitBadge({
  level,
  className,
}: {
  level: PositionFitLevel;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "text-[10px] font-extrabold uppercase",
        level === "ideal" && "border-green-600 bg-green-50 text-green-800",
        level === "ok" && "border-amber-500 bg-amber-50 text-amber-900",
        level === "mismatch" && "border-red-400 bg-red-50 text-red-800",
        level === "unknown" && "border-border text-muted-foreground",
        className,
      )}
    >
      {LABELS[level]}
    </Badge>
  );
}