"use client";

import { VotingStatus } from "@baba-tjba/shared";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { AwardsPanel } from "@/components/awards/awards-panel";
import { EmptyState } from "@/components/empty-state";
import { LoadingScreen } from "@/components/loading-screen";
import { PageHeader } from "@/components/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  apiAwardsSession,
  apiGetRankings,
  apiRankingYears,
  type RankingRow,
} from "@/lib/api";

const TABS = [
  { id: "rankings", label: "Rankings" },
  { id: "melhores", label: "Melhores do ano" },
] as const;

function RankingTable({ title, rows }: { title: string; rows: RankingRow[] }) {
  return (
    <section className="rounded-xl border-2 border-baba-blue/15 bg-white p-4">
      <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-baba-blue">
        {title}
      </h2>
      <ol className="mt-3 space-y-2">
        {rows.slice(0, 15).map((row) => (
          <li
            key={row.key}
            className="flex items-center justify-between gap-2 rounded-md bg-baba-sand px-3 py-2 text-sm font-semibold"
          >
            <span>
              <span className="mr-2 inline-flex size-6 items-center justify-center rounded-full bg-baba-blue text-xs font-extrabold text-white">
                {rows.findIndex((r) => r.value === row.value) + 1}
              </span>
              {row.name}
              {row.isGuest && (
                <span className="ml-1 text-xs text-muted-foreground">(convidado)</span>
              )}
              {row.matches != null && (
                <span className="ml-2 text-xs text-muted-foreground">
                  {row.matches} {row.matches === 1 ? "jogo" : "jogos"}
                </span>
              )}
            </span>
            <span className="font-extrabold text-baba-blue">{row.value}</span>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="text-sm text-muted-foreground">Sem dados nesta temporada ainda.</li>
        )}
      </ol>
    </section>
  );
}

function RankingsContent() {
  const { ready, accessToken, user } = useRequireAuth();
  const searchParams = useSearchParams();
  const tab = searchParams.get("aba") === "melhores" ? "melhores" : "rankings";
  const [year, setYear] = useState(() => new Date().getFullYear());
  const enabled = ready && Boolean(accessToken);

  const yearsQuery = useQuery({
    queryKey: ["ranking-years"],
    enabled,
    queryFn: () => apiRankingYears(accessToken!),
  });
  const rankingsQuery = useQuery({
    queryKey: ["rankings", year],
    enabled,
    queryFn: () => apiGetRankings(accessToken!, year),
  });
  const awardsQuery = useQuery({
    queryKey: ["awards", year],
    enabled,
    queryFn: () => apiAwardsSession(accessToken!, year),
  });

  if (!ready || !accessToken || !user) {
    return <LoadingScreen variant="plain" />;
  }

  const data = rankingsQuery.data;
  const votingOpen = awardsQuery.data?.session.status === VotingStatus.OPEN;
  const years = (yearsQuery.data ?? [year]).map((y) => ({
    value: String(y),
    label: String(y),
  }));

  return (
    <AppShell>
      <PageHeader
        title="Rankings"
        className="items-center"
        actions={
          <Select
            items={years}
            value={String(year)}
            onValueChange={(v) => {
              if (typeof v === "string") setYear(Number(v));
            }}
          >
            <SelectTrigger aria-label="Temporada" className="min-h-10 bg-white font-extrabold text-baba-blue">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {years.map((y) => (
                <SelectItem key={y.value} value={y.value}>
                  {y.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <div role="tablist" aria-label="Seções" className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1 sm:max-w-md">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="rankings-panel"
            onClick={() =>
              window.history.replaceState(null, "", t.id === "melhores" ? "?aba=melhores" : "/rankings")
            }
            className={`flex min-h-10 items-center justify-center gap-2 rounded-lg text-sm font-extrabold transition ${
              tab === t.id ? "bg-baba-blue text-white" : "text-baba-blue hover:bg-white/60"
            }`}
          >
            {t.label}
            {t.id === "melhores" && votingOpen && (
              <span className="size-2 rounded-full bg-emerald-500 ring-2 ring-white" role="img" aria-label="Votação aberta" />
            )}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="rankings-panel" aria-labelledby={`tab-${tab}`}>
        {tab === "melhores" ? (
          <AwardsPanel key={year} token={accessToken} year={year} role={user.role} rankings={data} />
        ) : rankingsQuery.isLoading ? (
          <p className="mt-6 text-sm font-semibold">Carregando rankings…</p>
        ) : !data ? (
          <EmptyState className="mt-6" title="Não foi possível carregar os rankings" description="Tente novamente em instantes." />
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <RankingTable title="Artilharia" rows={data.goals} />
            <RankingTable title="Assistências" rows={data.assists} />
            <RankingTable title="Melhor em campo" rows={data.motm} />
            <RankingTable title="Vitórias dos capitães" rows={data.captains ?? []} />
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function RankingsPage() {
  return (
    <Suspense fallback={<LoadingScreen variant="plain" />}>
      <RankingsContent />
    </Suspense>
  );
}
