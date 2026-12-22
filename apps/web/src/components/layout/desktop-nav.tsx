"use client";

import { usePathname } from "next/navigation";
import { NavLink } from "@/components/layout/nav-link";
import { navItemsForUser } from "@/lib/nav-config";
import type { PublicUser } from "@/lib/api";

export function DesktopNav({ user }: { user: PublicUser }) {
  const pathname = usePathname();
  const items = navItemsForUser(user);

  return (
    <nav
      className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 overflow-x-auto py-0.5 md:flex [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      aria-label="Navegação principal"
    >
      {items.map((item) => (
        <NavLink
          key={item.href}
          item={item}
          pathname={pathname}
          variant="header"
        />
      ))}
    </nav>
  );
}