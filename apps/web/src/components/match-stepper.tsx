import Link from "next/link";
import { cn } from "@/lib/utils";

type Step = {
  id: string;
  label: string;
  href: string;
  done: boolean;
  active: boolean;
  locked?: boolean;
  lockedReason?: string;
};

export function MatchStepper({ steps }: { steps: Step[] }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Etapas da partida">
      {steps.map((step) => {
        const className = cn(
          "rounded-full px-3 py-1.5 text-xs font-extrabold transition",
          step.active
            ? "bg-baba-yellow text-baba-blue-deep"
            : step.done
              ? "bg-baba-blue/15 text-baba-blue"
              : "bg-muted text-muted-foreground",
          step.locked
            ? "cursor-default opacity-50"
            : "cursor-pointer hover:opacity-90",
        );

        if (step.locked) {
          return (
            <span
              key={step.id}
              title={step.lockedReason}
              aria-disabled="true"
              className={className}
            >
              {step.label}
            </span>
          );
        }

        return (
          <Link key={step.id} href={step.href} className={className}>
            {step.label}
          </Link>
        );
      })}
    </nav>
  );
}
