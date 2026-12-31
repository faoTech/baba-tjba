"use client";

import { BAVI_CLUBS } from "@/components/bavi/bavi-teams";
import type { BaviPlayerCards, BaviPlayerStat, BaviStats } from "@/lib/api";

function names(rows: BaviPlayerStat[]) {
  if (rows.length === 0) return "—";
  return rows.map((row) => row.name).join(" · ");
}

function HighlightCard({
  label,
  value,
  detail,
  large = false,
}: {
  label: string;
  value: string;
  detail?: string;
  large?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border-2 border-baba-blue/15 bg-white ${large ? "p-5" : "p-3"}`}
    >
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p
        className={`mt-1 font-[family-name:var(--font-display)] font-extrabold text-baba-blue ${large ? "text-3xl" : "text-xl"}`}
      >
        {value}
      </p>
      {detail ? (
        <p className="mt-1 text-xs font-semibold text-muted-foreground">{detail}</p>
      ) : null}
    </div>
  );
}

function playerDetail(
  row: BaviPlayerStat | BaviPlayerCards | null,
  one: string,
  many: string,
) {
  if (!row) return undefined;
  const amount = "total" in row ? row.total : row.value;
  return `${amount} ${amount === 1 ? one : many}`;
}

export function BaviHighlights({
  stats,
  periodLabel,
  showCraque = true,
  size = "compact",
}: {
  stats: BaviStats;
  periodLabel: string;
  showCraque?: boolean;
  size?: "compact" | "page";
}) {
  const placar = stats.highlights.biggestPlacar;
  const craques = stats.highlights.craques;
  const craqueWins = craques[0]?.value;
  const page = size === "page";

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
        Destaques {periodLabel}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <HighlightCard
          label="Maior sequência de vitórias"
          value={`${stats.bahia.longestWinStreak} × ${stats.vitoria.longestWinStreak}`}
          detail={`${BAVI_CLUBS.BAHIA.name} · ${BAVI_CLUBS.VITORIA.name}`}
          large={page}
        />
        <HighlightCard
          label="Maior placar"
          value={
            placar ? `${placar.bahiaScore} × ${placar.vitoriaScore}` : "—"
          }
          detail={
            placar
              ? `${placar.year ? `${placar.year} · ` : ""}#${placar.editionNumber}`
              : "Nenhum jogo finalizado"
          }
          large={page}
        />
        <HighlightCard
          label="Maior artilheiro"
          value={stats.highlights.topScorer?.name ?? "—"}
          detail={playerDetail(stats.highlights.topScorer, "gol", "gols")}
          large={page}
        />
        <HighlightCard
          label="Mais cartões recebidos"
          value={stats.highlights.topCards?.name ?? "—"}
          detail={playerDetail(stats.highlights.topCards, "cartão", "cartões")}
          large={page}
        />
        {showCraque ? (
          <HighlightCard
            label="Craque"
            value={names(craques)}
            detail={
              craqueWins
                ? `${craqueWins} ${craqueWins === 1 ? "vez" : "vezes"} melhor em campo`
                : "Ninguém ganhou melhor em campo ainda"
            }
            large={page}
          />
        ) : null}
      </div>
    </section>
  );
}
