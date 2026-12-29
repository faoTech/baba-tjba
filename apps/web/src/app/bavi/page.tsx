"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import {
  BAVI_CLUBS,
  BaviMatchup,
  ClubCrest,
  type BaviClub,
} from "@/components/bavi/bavi-teams";
import { CreateMatchSheet } from "@/components/create-match-sheet";
import { EmptyState } from "@/components/empty-state";
import { LoadingScreen } from "@/components/loading-screen";
import { PageHeader } from "@/components/page-header";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { apiBaviStandings } from "@/lib/api";
import { canCreateMatch } from "@/lib/nav-config";

function formatStartsAt(iso: string | null) {
  if (!iso) return "Data a definir";
  return new Date(iso).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function Tally({ wins, goals }: { wins: number; goals: number }) {
  return (
    <div className="mt-2 rounded-lg bg-black/45 px-4 py-2">
      <p className="font-[family-name:var(--font-display)] text-4xl font-extrabold leading-none">
        {wins}
      </p>
      <p className="uppercase tracking-wide">{wins === 1 ? "vitória" : "vitórias"}</p>
      <p className="mt-1 text-white/80">{plural(goals, "gol", "gols")}</p>
    </div>
  );
}

function ResultSide({ club, winner }: { club: BaviClub; winner: BaviClub | null }) {
  const info = BAVI_CLUBS[club];
  const dim = winner && winner !== club;
  return (
    <div
      className={`flex min-w-0 flex-1 items-center gap-2 ${club === "VITORIA" ? "flex-row-reverse text-right" : ""} ${dim ? "opacity-60" : ""}`}
    >
      <ClubCrest club={club} size={40} decorative={false} />
      <span className={`hidden font-extrabold sm:inline ${info.text}`}>{info.name}</span>
    </div>
  );
}

export default function BaviPage() {
  const { ready, accessToken, user } = useRequireAuth();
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
  const leader = standings?.leader;

  return (
    <AppShell>
      <PageHeader
        title={`BaVi ${year}`}
        description="Histórico dos BaVis e placar geral do ano."
        className="items-center"
        actions={canCreateMatch(user) ? <CreateMatchSheet variant="header" baviOnly /> : undefined}
      />

      <BaviMatchup
        className="mt-6"
        left={{ club: "BAHIA", detail: <Tally wins={standings?.bahiaWins ?? 0} goals={standings?.bahiaGoals ?? 0} /> }}
        right={{ club: "VITORIA", detail: <Tally wins={standings?.vitoriaWins ?? 0} goals={standings?.vitoriaGoals ?? 0} /> }}
        label={`Time grande: ${leader ? BAVI_CLUBS[leader].name : "Empate / a definir"}`}
      />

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
          <ul className="mt-3 space-y-3">
            {editions.map((edition) => (
              <li key={edition.id}>
                <Link
                  href={`/partidas/${edition.matchId}`}
                  className="block overflow-hidden rounded-xl border-2 border-baba-blue/15 bg-white transition hover:border-baba-blue"
                >
                  <div className="grid h-1.5 grid-cols-2">
                    <div style={{ background: BAVI_CLUBS.BAHIA.stripe }} />
                    <div style={{ background: BAVI_CLUBS.VITORIA.stripe }} />
                  </div>
                  <div className="p-3 text-center">
                    <p className="text-sm font-extrabold text-baba-ink">
                      #{edition.editionNumber} {edition.matchTitle ?? "BaVi"}
                    </p>
                    <p className="text-xs font-semibold text-muted-foreground">
                      {formatStartsAt(edition.startsAt)}
                    </p>
                    <div className="mx-auto mt-2 flex max-w-md items-center gap-3">
                      <ResultSide club="BAHIA" winner={edition.winner} />
                      <p className="font-[family-name:var(--font-display)] text-3xl font-extrabold">
                        {edition.bahiaScore} × {edition.vitoriaScore}
                      </p>
                      <ResultSide club="VITORIA" winner={edition.winner} />
                    </div>
                    <p className={`mt-1 text-xs font-extrabold ${edition.winner ? BAVI_CLUBS[edition.winner].text : "text-muted-foreground"}`}>
                      {edition.winner ? `${BAVI_CLUBS[edition.winner].name} venceu` : "Empate"}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
