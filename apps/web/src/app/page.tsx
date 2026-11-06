"use client";

import Image from "next/image";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { useRequireAuth } from "@/hooks/use-require-auth";

export default function Home() {
  const { ready, user } = useRequireAuth();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

  if (!ready || !user) {
    return (
      <main className="jersey-stripes flex min-h-dvh items-center justify-center text-white">
        <p className="font-semibold">Carregando…</p>
      </main>
    );
  }

  return (
    <AppShell>
      <div className="flex flex-col items-center text-center">
        <Image
          src="/logo-baba-tjba.png"
          alt="Logo Baba Amigos do TJBA"
          width={180}
          height={210}
          priority
          className="mb-4 h-auto w-36 drop-shadow-md"
        />
        <p className="font-[family-name:var(--font-display)] text-xs font-semibold uppercase tracking-[0.2em] text-[var(--baba-blue)]">
          Desde 1991 · Praia de Piatã
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold text-[var(--baba-blue)]">
          Olá, {user.name}
        </h1>
        <p className="mt-2 max-w-md text-sm font-medium text-[var(--baba-ink)]/80">
          Futebol é amizade. Gerencie perfil, mensalidade e, em breve, presença
          e times azul/amarelo.
        </p>

        <div className="mt-8 grid w-full max-w-md gap-3 sm:grid-cols-2">
          <Link
            href="/partidas"
            className="rounded-md bg-[var(--baba-blue)] px-4 py-3 text-center text-sm font-extrabold text-white sm:col-span-2"
          >
            Partidas e presença
          </Link>
          <Link
            href="/perfil"
            className="rounded-md bg-[var(--baba-yellow)] px-4 py-3 text-center text-sm font-extrabold text-[var(--baba-blue-deep)]"
          >
            Meu perfil
          </Link>
          <Link
            href="/financeiro"
            className="rounded-md border-2 border-[var(--baba-blue)] px-4 py-3 text-center text-sm font-extrabold text-[var(--baba-blue)]"
          >
            Financeiro
          </Link>
          <a
            href={`${apiUrl}/api/docs`}
            target="_blank"
            rel="noreferrer"
            className="rounded-md border-2 border-[var(--baba-blue)]/40 px-4 py-3 text-center text-sm font-extrabold text-[var(--baba-blue)] sm:col-span-2"
          >
            API Docs (Swagger)
          </a>
        </div>

        <p className="mt-10 text-xs font-medium uppercase tracking-widest text-[var(--baba-ink)]/50">
          Fase 8 · Comunicados + Banner
        </p>
      </div>
    </AppShell>
  );
}
