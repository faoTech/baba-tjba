"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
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
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>(
      "[data-active=true]",
    );
    active?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [steps]);

  return (
    <nav
      ref={navRef}
      className="flex gap-2 overflow-x-auto overscroll-x-contain py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      aria-label="Etapas da partida"
    >
      {steps.map((step) => {
        const className = cn(
          "shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-extrabold transition",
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
              data-active={step.active ? "true" : undefined}
              className={className}
            >
              {step.label}
            </span>
          );
        }

        return (
          <Link
            key={step.id}
            href={step.href}
            data-active={step.active ? "true" : undefined}
            className={className}
          >
            {step.label}
          </Link>
        );
      })}
    </nav>
  );
}
