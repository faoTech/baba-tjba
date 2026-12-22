"use client";

import { AppHeader } from "@/components/layout/app-header";
import { BottomNav } from "@/components/layout/bottom-nav";
import { useAuthStore } from "@/stores/auth-store";

export function AppShell({
  children,
  wide = false,
}: {
  children: React.ReactNode;
  wide?: boolean;
}) {
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return (
      <div className="min-h-dvh bg-background text-foreground">{children}</div>
    );
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader user={user} />
      <main
        className={`mx-auto px-4 py-6 pb-24 md:pb-6 ${
          wide ? "max-w-6xl" : "max-w-3xl"
        }`}
      >
        {children}
      </main>
      <BottomNav user={user} />
    </div>
  );
}