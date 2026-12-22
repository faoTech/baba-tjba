import Link from "next/link";
import { cn } from "@/lib/utils";

type Step = {
  id: string;
  label: string;
  href: string;
  done: boolean;
  active: boolean;
};

export function MatchStepper({ steps }: { steps: Step[] }) {
  return (
    <nav
      className="flex flex-wrap gap-2"
      aria-label="Etapas da partida"
    >
      {steps.map((step) => (
        <Link
          key={step.id}
          href={step.href}
          className={cn(
            "rounded-full px-3 py-1.5 text-xs font-extrabold transition",
            step.active
              ? "bg-baba-yellow text-baba-blue-deep"
              : step.done
                ? "bg-baba-blue/15 text-baba-blue"
                : "bg-muted text-muted-foreground",
          )}
        >
          {step.label}
        </Link>
      ))}
    </nav>
  );
}