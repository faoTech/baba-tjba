"use client";

import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/app-shell";
import { BaviHighlights } from "@/components/bavi/bavi-highlights";
import { EmptyState } from "@/components/empty-state";
import { LoadingScreen } from "@/components/loading-screen";
import { MatchBackLink } from "@/components/match-back-link";
import { PageHeader } from "@/components/page-header";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { apiBaviStats } from "@/lib/api";

export default function BaviGeralPage() {
  const { ready, accessToken } = useRequireAuth();
  const enabled = ready && Boolean(accessToken);

  const statsQuery = useQuery({
    queryKey: ["bavi-stats", "all"],
    enabled,
    queryFn: () => apiBaviStats(accessToken!, "all"),
  });

  if (!ready) {
    return <LoadingScreen variant="plain" />;
  }

  const stats = statsQuery.data;

  return (
    <AppShell>
      <MatchBackLink href="/bavi" label="BaVi" />
      <PageHeader
        className="mt-3"
        title="Dados gerais do BaVi"
        description="Soma de todos os anos, com jogos finalizados e encerrados."
      />

      {statsQuery.isLoading ? (
        <p className="mt-6 text-sm font-semibold">Carregando dados gerais…</p>
      ) : !stats || stats.matches === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Nenhum BaVi finalizado no histórico"
            description="Quando um BaVi for finalizado, a sequência, o placar, a artilharia e os cartões entram aqui."
          />
        </div>
      ) : (
        <div className="mt-6">
          <BaviHighlights
            stats={stats}
            periodLabel="de todos os anos"
            showCraque={false}
            size="page"
          />
        </div>
      )}
    </AppShell>
  );
}
