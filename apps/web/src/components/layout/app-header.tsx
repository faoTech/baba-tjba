"use client";

import Link from "next/link";
import { NotificationBell } from "@/components/notification-bell";
import { DesktopNav } from "@/components/layout/desktop-nav";
import { NavSheet } from "@/components/layout/nav-sheet";
import { UserMenu } from "@/components/layout/user-menu";
import type { PublicUser } from "@/lib/api";

export function AppHeader({ user }: { user: PublicUser }) {
  return (
    <header className="header-surface sticky top-0 z-50 border-b-4 border-baba-yellow shadow-sm">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-3 py-2 sm:px-4 sm:py-2.5">
        <Link
          href="/"
          className="shrink-0 font-[family-name:var(--font-display)] text-base font-extrabold tracking-wide text-white sm:text-lg"
        >
          Baba TJBA
        </Link>

        <DesktopNav user={user} />

        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
          <NotificationBell />
          <UserMenu user={user} />
          <NavSheet user={user} />
        </div>
      </div>
    </header>
  );
}