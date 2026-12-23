"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { LoadingScreen } from "@/components/loading-screen";
import { PageHeader } from "@/components/page-header";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { apiBaviStandings } from "@/lib/api";

function formatStartsAt(iso: string | null) {
  if (!iso) return "Data a definir";
  return new Date(iso).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function leaderLabel(leader: "BAHIA" | "VITORIA" | null) {
  if (leader === "BAHIA") return "Bahia";
  if (leader === "VITORIA") return "Vitória";
  return "Empate / a definir";
}

export default function BaviPage() {
  const { ready, accessToken } = useRequireAuth();
  const year = new Date().getFullYear();

  const standingsQuery = useQuery({
    queryKey: ["bavi", year],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiBaviStandings(accessToken!, year),
  });

  if (!ready) {
    return <LoadingScreen variant="plain" />;
  }

  const standings = standingsQuery.data;
  const editions = standings?.editions ?? [];

  return (
    <AppShell>
      <PageHeader
        title={`BaVi ${year}`}
        description="Histórico dos BaVis e placar geral do ano."
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-blue-900 p-5 text-white">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-200">
            Bahia
          </p>
          <p className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold">
            {standings?.bahiaWins ?? 0}{" "}
            <span className="text-lg font-bold text-blue-200">vitórias</span>
          </p>
          <p className="text-sm font-semibold text-blue-100">
            {standings?.bahiaGoals ?? 0} gols
          </p>
        </div>
        <div className="rounded-2xl bg-red-800 p-5 text-white">
          <p className="text-xs font-bold uppercase tracking-widest text-red-200">
            Vitória
          </p>
          <p className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold">
            {standings?.vitoriaWins ?? 0}{" "}
            <span className="text-lg font-bold text-red-200">vitórias</span>
          </p>
          <p className="text-sm font-semibold text-red-100">
            {standings?.vitoriaGoals ?? 0} gols
          </p>
        </div>
      </div>

      <p className="mt-4 text-center text-sm font-extrabold text-baba-blue">
        Time grande: {leaderLabel(standings?.leader ?? null)}
      </p>

      <section className="mt-6">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
          Histórico
        </h2>
        {standingsQuery.isLoading ? (
          <p className="mt-3 text-sm font-semibold">Carregando histórico…</p>
        ) : editions.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="Nenhum BaVi registrado ainda"
              description="Quando um BaVi for finalizado em Partidas, o placar entra neste histórico."
            />
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {editions.map((edition) => (
              <li
                key={edition.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-3 text-sm font-semibold ring-1 ring-baba-blue/15"
              >
                <div>
                  <p className="font-extrabold text-baba-blue">
                    #{edition.editionNumber}{" "}
                    {edition.matchTitle ?? "BaVi"}
                  </p>
                  <p className="text-xs font-semibold text-muted-foreground">
                    {formatStartsAt(edition.startsAt)}
                  </p>
                  <p className="mt-1">
                    Bahia {edition.bahiaScore}×{edition.vitoriaScore} Vitória
                    {edition.winner && (
                      <span className="ml-2 text-xs text-baba-ink/60">
                        venceu {leaderLabel(edition.winner)}
                      </span>
                    )}
                  </p>
                </div>
                <Link
                  href={`/partidas/${edition.matchId}`}
                  className="text-xs font-bold text-baba-blue underline"
                >
                  Ver partida
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
