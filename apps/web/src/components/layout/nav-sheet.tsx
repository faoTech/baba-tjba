"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MenuIcon, XIcon } from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { NavLink } from "@/components/layout/nav-link";
import { isNavActive, secondaryNavItems } from "@/lib/nav-config";
import type { PublicUser } from "@/lib/api";
import { cn } from "@/lib/utils";

export function NavSheet({ user }: { user: PublicUser }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = secondaryNavItems(user);
  const active = items.some(({ href }) => isNavActive(pathname, href));

  // O painel usa um portal, fora da barra ocultada no desktop.
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 48rem)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        ref={trigger}
        className={cn(
          "relative flex min-h-12 min-w-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-baba-blue",
          active || open ? "bg-secondary text-baba-blue" : "text-baba-ink hover:bg-muted",
        )}
      >
        {active && (
          <span
            aria-hidden
            className="absolute top-0 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-baba-yellow"
          />
        )}
        <MenuIcon className="size-5" aria-hidden />
        <span className="leading-tight">Menu</span>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        finalFocus={trigger}
        showCloseButton={false}
        className="max-h-[85dvh] gap-1 overflow-y-auto rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="flex-row items-center justify-between px-5 py-2">
          <SheetTitle className="font-[family-name:var(--font-display)] text-2xl font-bold text-baba-blue">
            Mais opções
          </SheetTitle>
          <SheetClose
            aria-label="Fechar menu"
            className="grid size-12 place-items-center rounded-full text-baba-blue hover:bg-secondary focus-visible:outline-2"
          >
            <XIcon className="size-6" aria-hidden />
          </SheetClose>
        </SheetHeader>
        <nav aria-label="Mais opções" className="flex flex-col gap-1 px-4 [&_a]:min-h-12 [&_a]:text-base">
          {items.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              pathname={pathname}
              variant="sheet"
              onNavigate={() => setOpen(false)}
            />
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}