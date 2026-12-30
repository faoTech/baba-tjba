"use client";

import { MatchStatus, MatchType, matchStatusLabel } from "@baba-tjba/shared";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { ClubCrest } from "@/components/bavi/bavi-teams";
import { CreateMatchSheet } from "@/components/create-match-sheet";
import { EmptyState } from "@/components/empty-state";
import { LoadingScreen } from "@/components/loading-screen";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { apiListMatches, type PublicMatch } from "@/lib/api";
import { canCreateMatch } from "@/lib/nav-config";

function isHistory(match: PublicMatch) {
  return (
    match.status === MatchStatus.FINISHED ||
    match.status === MatchStatus.CANCELLED
  );
}

function MatchList({
  title,
  matches,
  empty,
}: {
  title: string;
  matches: PublicMatch[];
  empty: string;
}) {
  return (
    <section className="mt-6">
      <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wide text-baba-blue">
        {title}
      </h2>
      {matches.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-baba-blue/15 px-4 py-5 text-center text-sm font-semibold text-muted-foreground">
          {empty}
        </p>
      ) : (
        <ul className="space-y-3">
          {matches.map((match) => (
            <li key={match.id}>
              <MatchRow match={match} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MatchRow({ match }: { match: PublicMatch }) {
  const starts = new Date(match.startsAt);
  const past = isHistory(match);
  const isBavi = match.type === MatchType.BAVI;
  const weekday = starts.toLocaleDateString("pt-BR", { weekday: "long" });
  const time = starts.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const heading = match.title || (isBavi ? "BaVi" : "Baba TJBA");
  const dayLabel = weekday.charAt(0).toUpperCase() + weekday.slice(1);

  return (
    <Link
      href={`/partidas/${match.id}`}
      className="flex items-center gap-3 rounded-xl border-2 border-baba-blue/15 bg-card p-3 transition hover:border-baba-blue focus-visible:border-baba-blue focus-visible:outline-none"
    >
      <div
        className={`flex size-14 shrink-0 flex-col items-center justify-center rounded-lg leading-none ${
          past ? "bg-secondary text-baba-blue-deep" : "bg-baba-blue text-white"
        }`}
      >
        <span className="font-[family-name:var(--font-display)] text-2xl font-extrabold">
          {String(starts.getDate()).padStart(2, "0")}
        </span>
        <span className="text-[11px] font-bold uppercase">
          {starts.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {isBavi && (
            <span className="flex shrink-0 items-center gap-0.5">
              <ClubCrest club="BAHIA" size={20} />
              <ClubCrest club="VITORIA" size={20} />
            </span>
          )}
          <p className="truncate font-extrabold text-baba-blue">{heading}</p>
        </div>
        <p className="text-sm font-semibold">
          {dayLabel}, {time} · {match.location}
          {past && ` · ${starts.getFullYear()}`}
        </p>
        {(match.blueCaptainName || match.yellowCaptainName) && (
          <p className="truncate text-xs font-medium text-muted-foreground">
            {match.blueCaptainName ?? "—"} × {match.yellowCaptainName ?? "—"}
          </p>
        )}
      </div>
      <Badge
        className={`font-extrabold ${
          past
            ? "bg-muted text-muted-foreground"
            : match.status === MatchStatus.LIVE
              ? "bg-emerald-600 text-white"
              : match.status === MatchStatus.FINALIZED
                ? "bg-baba-yellow text-baba-blue-deep"
                : "bg-baba-blue text-white"
        }`}
      >
        {matchStatusLabel(match.status)}
      </Badge>
      <ChevronRight className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
    </Link>
  );
}

export default function PartidasPage() {
  const { ready, accessToken, user } = useRequireAuth();

  const matchesQuery = useQuery({
    queryKey: ["matches"],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiListMatches(accessToken!),
  });

  if (!ready) {
    return <LoadingScreen variant="plain" />;
  }

  const matches = matchesQuery.data ?? [];
  const time = (m: PublicMatch) => new Date(m.startsAt).getTime();
  const current = matches
    .filter((m) => !isHistory(m))
    .sort(
      (a, b) =>
        Number(b.status === MatchStatus.LIVE) -
          Number(a.status === MatchStatus.LIVE) ||
        Number(b.status === MatchStatus.FINALIZED) -
          Number(a.status === MatchStatus.FINALIZED) ||
        time(a) - time(b),
    );
  const history = matches.filter(isHistory).sort((a, b) => time(b) - time(a));

  return (
    <AppShell>
      <PageHeader
        title="Partidas"
        className="items-center"
        actions={canCreateMatch(user) ? <CreateMatchSheet variant="header" /> : undefined}
      />

      {matchesQuery.isLoading ? (
        <p className="mt-6 text-sm font-semibold">Carregando partidas…</p>
      ) : matchesQuery.isError ? (
        <EmptyState
          className="mt-6"
          title="Não foi possível carregar as partidas"
          description="Tente novamente em instantes."
        />
      ) : matches.length === 0 ? (
        <EmptyState
          className="mt-6"
          title="Nenhuma partida ainda"
          description={
            canCreateMatch(user)
              ? "Use o botão + para criar a primeira partida."
              : "Quando a diretoria criar um baba, ele aparece aqui."
          }
        />
      ) : (
        <>
          <MatchList
            title="Em curso"
            matches={current}
            empty="Nenhuma partida em curso."
          />
          <MatchList
            title="Histórico"
            matches={history}
            empty="As partidas encerradas aparecem aqui."
          />
        </>
      )}
    </AppShell>
  );
}
