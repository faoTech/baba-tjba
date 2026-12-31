"use client";

import { usePathname } from "next/navigation";
import type { PublicUser } from "@/lib/api";
import { canCreateMatch, primaryNavItems } from "@/lib/nav-config";
import { CreateMatchSheet } from "@/components/create-match-sheet";
import { NavLink } from "@/components/layout/nav-link";
import { NavSheet } from "@/components/layout/nav-sheet";

export function BottomNav({ user }: { user: PublicUser }) {
  const pathname = usePathname();
  const links = primaryNavItems(user).map((item) => (
    <NavLink key={item.href} item={item} pathname={pathname} variant="bottom" />
  ));
  const middle = Math.ceil(links.length / 2);

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-baba-yellow bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(11,26,58,0.08)] md:hidden"
      aria-label="Navegação principal"
    >
      <div className="mx-auto flex max-w-3xl items-stretch px-1">
        {links.slice(0, middle)}
        {canCreateMatch(user) && (
          <div className="flex shrink-0 justify-center px-1">
            <CreateMatchSheet variant="nav" />
          </div>
        )}
        {links.slice(middle)}
        <NavSheet user={user} />
      </div>
    </nav>
  );
}
