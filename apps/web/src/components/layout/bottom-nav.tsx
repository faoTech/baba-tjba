"use client";

import { usePathname } from "next/navigation";
import type { PublicUser } from "@/lib/api";
import { canCreateMatch, primaryNavItems, type NavItem } from "@/lib/nav-config";
import { CreateMatchSheet } from "@/components/create-match-sheet";
import { NavLink } from "@/components/layout/nav-link";

export function BottomNav({ user }: { user: PublicUser }) {
  const pathname = usePathname();
  const items = primaryNavItems(user);
  const middle = Math.ceil(items.length / 2);

  const renderItems = (list: NavItem[]) =>
    list.map((item) => (
      <NavLink
        key={item.href}
        item={item}
        pathname={pathname}
        variant="bottom"
      />
    ));

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-baba-yellow bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(11,26,58,0.08)] md:hidden"
      aria-label="Navegação principal"
    >
      <div className="mx-auto flex max-w-3xl items-stretch justify-around px-1">
        {canCreateMatch(user) ? (
          <>
            <div className="flex flex-1 basis-0">{renderItems(items.slice(0, middle))}</div>
            <div className="flex shrink-0 justify-center px-1">
              <CreateMatchSheet variant="nav" />
            </div>
            <div className="flex flex-1 basis-0">{renderItems(items.slice(middle))}</div>
          </>
        ) : (
          renderItems(items)
        )}
      </div>
    </nav>
  );
}
