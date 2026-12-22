"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { MenuIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { NavLink } from "@/components/layout/nav-link";
import { secondaryNavItems, type NavItem } from "@/lib/nav-config";
import type { PublicUser } from "@/lib/api";

function NavList({
  items,
  pathname,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate: () => void;
}) {
  return (
    <>
      {items.map((item) => (
        <NavLink
          key={item.href}
          item={item}
          pathname={pathname}
          variant="sheet"
          onNavigate={onNavigate}
        />
      ))}
    </>
  );
}

export function NavSheet({ user }: { user: PublicUser }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = secondaryNavItems(user);

  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="min-h-11 min-w-11 bg-white/15 text-white hover:bg-white/25 hover:text-white md:hidden"
            aria-label="Abrir menu"
          />
        }
      >
        <MenuIcon className="size-5" />
      </SheetTrigger>
      <SheetContent side="right" className="w-[min(100vw-2rem,20rem)]">
        <SheetHeader>
          <SheetTitle className="font-[family-name:var(--font-display)] text-baba-blue">
            Mais opções
          </SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-1 px-4 pb-6">
          {items.length === 0 ? (
            <p className="text-sm font-medium text-muted-foreground">
              Use o menu inferior para as seções principais.
            </p>
          ) : (
            <NavList items={items} pathname={pathname} onNavigate={close} />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}