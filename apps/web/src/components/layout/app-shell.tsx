"use client";

import { AppHeader } from "@/components/layout/app-header";
import { BottomNav } from "@/components/layout/bottom-nav";
import { useAuthStore } from "@/stores/auth-store";

export function AppShell({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return (
      <div className="min-h-dvh bg-background text-foreground">{children}</div>
    );
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl px-4 py-6 pb-24 md:pb-6">{children}</main>
      <BottomNav user={user} />
    </div>
  );
}