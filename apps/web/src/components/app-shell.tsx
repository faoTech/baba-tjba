"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { NotificationBell } from "@/components/notification-bell";
import { useAuthStore } from "@/stores/auth-store";

const links = [
  { href: "/", label: "Início" },
  { href: "/partidas", label: "Partidas" },
  { href: "/bavi", label: "BaVi" },
  { href: "/comunicados", label: "Avisos" },
  { href: "/rankings", label: "Rankings" },
  { href: "/melhores", label: "Melhores" },
  { href: "/perfil", label: "Perfil" },
  { href: "/financeiro", label: "Financeiro" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, clearSession } = useAuthStore();

  return (
    <div className="min-h-dvh bg-[var(--baba-sand)] text-[var(--baba-ink)]">
      <header className="jersey-stripes border-b-4 border-[var(--baba-yellow)]">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-[family-name:var(--font-display)] text-lg font-extrabold tracking-wide text-white">
              Baba TJBA
            </p>
            {user && (
              <p className="text-xs font-semibold text-[var(--baba-yellow)]">
                {user.name} · {user.role}
              </p>
            )}
          </div>
          <nav className="flex flex-wrap items-center gap-2">
            {links.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-md px-3 py-2 text-sm font-bold ${
                    active
                      ? "bg-[var(--baba-yellow)] text-[var(--baba-blue-deep)]"
                      : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <NotificationBell />
            <button
              type="button"
              onClick={() => {
                clearSession();
                router.push("/login");
              }}
              className="rounded-md border border-white/70 px-3 py-2 text-sm font-bold text-white"
            >
              Sair
            </button>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 py-6">{children}</div>
    </div>
  );
}
