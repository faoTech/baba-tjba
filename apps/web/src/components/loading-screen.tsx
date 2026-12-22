import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type LoadingScreenProps = {
  label?: string;
  variant?: "plain" | "branded";
  className?: string;
};

export function LoadingScreen({
  label = "Carregando…",
  variant = "branded",
  className,
}: LoadingScreenProps) {
  if (variant === "plain") {
    return (
      <main
        className={cn(
          "flex min-h-dvh items-center justify-center bg-background font-semibold text-foreground",
          className,
        )}
      >
        {label}
      </main>
    );
  }

  return (
    <main
      className={cn(
        "header-surface flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-white",
        className,
      )}
    >
      <p className="font-[family-name:var(--font-display)] text-lg font-extrabold">
        {label}
      </p>
      <div className="flex w-full max-w-xs flex-col gap-2">
        <Skeleton className="h-3 w-full bg-white/30" />
        <Skeleton className="h-3 w-4/5 bg-white/25" />
        <Skeleton className="h-3 w-3/5 bg-white/20" />
      </div>
    </main>
  );
}