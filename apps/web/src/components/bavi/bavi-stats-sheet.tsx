"use client";

import { BaviHighlights } from "@/components/bavi/bavi-highlights";
import { BAVI_CLUBS, ClubCrest } from "@/components/bavi/bavi-teams";
import { EmptyState } from "@/components/empty-state";
import type { BaviSeason } from "@/lib/api";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type {
  BaviClubStats,
  BaviPlayerCards,
  BaviPlayerStat,
  BaviStats,
} from "@/lib/api";

function StatRow({
  label,
  bahia,
  vitoria,
}: {
  label: string;
  bahia: string | number;
  vitoria: string | number;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-md bg-baba-sand px-3 py-2 text-sm font-semibold">
      <span className={`text-left font-extrabold ${BAVI_CLUBS.BAHIA.text}`}>
        {bahia}
      </span>
      <span className="text-center text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className={`text-right font-extrabold ${BAVI_CLUBS.VITORIA.text}`}>
        {vitoria}
      </span>
    </div>
  );
}

function RankingList({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: BaviPlayerStat[];
  empty: string;
}) {
  return (
    <section>
      <h3 className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm font-semibold text-muted-foreground">{empty}</p>
      ) : (
        <ol className="mt-2 space-y-1.5">
          {rows.slice(0, 10).map((row, index) => (
            <li
              key={row.key}
              className="flex items-center justify-between gap-2 rounded-md bg-baba-sand px-3 py-2 text-sm font-semibold"
            >
              <span>
                <span className="mr-2 inline-flex size-6 items-center justify-center rounded-full bg-baba-blue text-xs font-extrabold text-white">
                  {index + 1}
                </span>
                {row.name}
                {row.isGuest && (
                  <span className="ml-1 text-xs text-muted-foreground">
                    (convidado)
                  </span>
                )}
              </span>
              <span className="font-extrabold text-baba-blue">{row.value}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function CardsList({
  rows,
  empty,
}: {
  rows: BaviPlayerCards[];
  empty: string;
}) {
  return (
    <section>
      <h3 className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
        Cartões
      </h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm font-semibold text-muted-foreground">
          {empty}
        </p>
      ) : (
        <ol className="mt-2 space-y-1.5">
          {rows.slice(0, 10).map((row) => (
            <li
              key={row.key}
              className="flex items-center justify-between gap-2 rounded-md bg-baba-sand px-3 py-2 text-sm font-semibold"
            >
              <span>
                {row.name}
                {row.isGuest && (
                  <span className="ml-1 text-xs text-muted-foreground">
                    (convidado)
                  </span>
                )}
              </span>
              <span className="text-xs font-extrabold text-baba-blue">
                {row.yellow}A · {row.red}V · {row.blue}Az
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function clubLine(stats: BaviClubStats, key: keyof BaviClubStats) {
  const value = stats[key];
  return typeof value === "number" ? value : "—";
}

export function BaviStatsSheet({
  open,
  onOpenChange,
  year,
  stats,
  loading,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  year: BaviSeason;
  stats: BaviStats | undefined;
  loading: boolean;
}) {
  const periodLabel = year === "all" ? "de todos os anos" : `de ${year}`;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-[family-name:var(--font-display)] text-xl font-extrabold text-baba-blue">
            {year === "all"
              ? "Estatísticas globais do BaVi"
              : `Estatísticas do BaVi ${year}`}
          </SheetTitle>
          <SheetDescription>
            {year === "all"
              ? "Soma dos jogos finalizados e encerrados de todos os anos."
              : "Jogos finalizados e encerrados da temporada."}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-6 px-4 pb-6">
          {loading ? (
            <p className="text-sm font-semibold">Carregando estatísticas…</p>
          ) : !stats || stats.matches === 0 ? (
            <EmptyState
              title={
                year === "all"
                  ? "Nenhum BaVi finalizado no histórico"
                  : "Nenhum BaVi finalizado neste ano"
              }
              description="Quando um BaVi for finalizado, gols, cartões e rankings entram aqui."
            />
          ) : (
            <>
              <BaviHighlights stats={stats} periodLabel={periodLabel} />
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ClubCrest club="BAHIA" size={28} />
                    <span className={`font-extrabold ${BAVI_CLUBS.BAHIA.text}`}>
                      Bahia
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`font-extrabold ${BAVI_CLUBS.VITORIA.text}`}>
                      Vitória
                    </span>
                    <ClubCrest club="VITORIA" size={28} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <StatRow
                    label="Jogos"
                    bahia={stats.bahia.matches}
                    vitoria={stats.vitoria.matches}
                  />
                  <StatRow
                    label="Vitórias"
                    bahia={stats.bahia.wins}
                    vitoria={stats.vitoria.wins}
                  />
                  <StatRow
                    label="Empates"
                    bahia={stats.bahia.draws}
                    vitoria={stats.vitoria.draws}
                  />
                  <StatRow
                    label="Gols feitos"
                    bahia={stats.bahia.goalsFor}
                    vitoria={stats.vitoria.goalsFor}
                  />
                  <StatRow
                    label="Gols sofridos"
                    bahia={stats.bahia.goalsAgainst}
                    vitoria={stats.vitoria.goalsAgainst}
                  />
                  <StatRow
                    label="Saldo"
                    bahia={stats.bahia.goalDifference}
                    vitoria={stats.vitoria.goalDifference}
                  />
                  <StatRow
                    label="Média de gols"
                    bahia={stats.bahia.goalsPerMatch}
                    vitoria={stats.vitoria.goalsPerMatch}
                  />
                  <StatRow
                    label="Sem sofrer gol"
                    bahia={stats.bahia.cleanSheets}
                    vitoria={stats.vitoria.cleanSheets}
                  />
                  <StatRow
                    label="Maior sequência"
                    bahia={stats.bahia.longestWinStreak}
                    vitoria={stats.vitoria.longestWinStreak}
                  />
                  <StatRow
                    label="Maior placar"
                    bahia={
                      stats.bahia.biggestWin
                        ? `${stats.bahia.biggestWin.goalsFor} × ${stats.bahia.biggestWin.goalsAgainst}`
                        : "—"
                    }
                    vitoria={
                      stats.vitoria.biggestWin
                        ? `${stats.vitoria.biggestWin.goalsFor} × ${stats.vitoria.biggestWin.goalsAgainst}`
                        : "—"
                    }
                  />
                  <StatRow
                    label="Cartões amarelos"
                    bahia={clubLine(stats.bahia, "yellowCards")}
                    vitoria={clubLine(stats.vitoria, "yellowCards")}
                  />
                  <StatRow
                    label="Cartões vermelhos"
                    bahia={clubLine(stats.bahia, "redCards")}
                    vitoria={clubLine(stats.vitoria, "redCards")}
                  />
                  <StatRow
                    label="Cartões azuis"
                    bahia={clubLine(stats.bahia, "blueCards")}
                    vitoria={clubLine(stats.vitoria, "blueCards")}
                  />
                </div>
              </section>

              <RankingList
                title="Artilharia"
                rows={stats.scorers}
                empty={
                  year === "all"
                    ? "Nenhum gol registrado no histórico."
                    : "Nenhum gol registrado neste ano."
                }
              />
              <RankingList
                title="Assistências"
                rows={stats.assists}
                empty={
                  year === "all"
                    ? "Nenhuma assistência registrada no histórico."
                    : "Nenhuma assistência registrada neste ano."
                }
              />
              <CardsList
                rows={stats.cards}
                empty={
                  year === "all"
                    ? "Nenhum cartão no histórico."
                    : "Nenhum cartão neste ano."
                }
              />
              <RankingList
                title="Craque"
                rows={stats.craques}
                empty={
                  year === "all"
                    ? "Ainda não há craque no histórico."
                    : "Ainda não há craque votado neste ano."
                }
              />
              <RankingList
                title="Vitórias como capitão"
                rows={stats.captains}
                empty={
                  year === "all"
                    ? "Nenhuma vitória de capitão no histórico."
                    : "Nenhuma vitória de capitão neste ano."
                }
              />
              <RankingList
                title="Jogos"
                rows={stats.appearances}
                empty={
                  year === "all"
                    ? "Nenhuma escalação registrada no histórico."
                    : "Nenhuma escalação registrada neste ano."
                }
              />

              <section>
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
                  Jogo a jogo
                </h3>
                <ul className="mt-2 space-y-3">
                  {stats.editions.map((edition) => (
                    <li
                      key={edition.matchId}
                      className="rounded-xl border-2 border-baba-blue/15 bg-white p-3"
                    >
                      <p className="text-sm font-extrabold text-baba-ink">
                        {edition.year ? `${edition.year} · ` : ""}#
                        {edition.editionNumber} {edition.matchTitle ?? "BaVi"}
                      </p>
                      <p className="font-[family-name:var(--font-display)] text-2xl font-extrabold">
                        {edition.bahiaScore} × {edition.vitoriaScore}
                      </p>
                      {edition.goals.length === 0 ? (
                        <p className="mt-1 text-xs font-semibold text-muted-foreground">
                          Sem gols neste jogo.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-1 text-xs font-semibold">
                          {edition.goals.map((goal, index) => (
                            <li key={`${edition.matchId}-${index}`}>
                              <span
                                className={
                                  goal.team === "BAHIA"
                                    ? BAVI_CLUBS.BAHIA.text
                                    : BAVI_CLUBS.VITORIA.text
                                }
                              >
                                {goal.playerName}
                              </span>
                              {goal.assistName
                                ? ` (assist. ${goal.assistName})`
                                : ""}
                              {goal.minute != null ? ` · ${goal.minute}'` : ""}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
