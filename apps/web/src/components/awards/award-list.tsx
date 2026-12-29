import { AwardCategory, bestXiSlotLabel } from "@baba-tjba/shared";
import { ChevronDown } from "lucide-react";
import type { RankingRow, SeasonAward } from "@/lib/api";

export const AWARD_LABEL: Record<string, string> = {
  BEST_PLAYER: "Melhor jogador",
  BEST_CAPTAIN: "Melhor capitão",
  TOP_SCORER: "Artilheiro",
  TOP_ASSIST: "Assistências",
  FAIR_PLAY: "Fair Play",
  BEST_XI: "Melhor onze",
};

const UNITS: Record<string, [string, string]> = {
  BEST_PLAYER: ["vez melhor em campo", "vezes melhor em campo"],
  BEST_CAPTAIN: ["vitória", "vitórias"],
  TOP_SCORER: ["gol", "gols"],
  TOP_ASSIST: ["assistência", "assistências"],
};

function plural(value: number, [one, many]: [string, string]) {
  return `${value} ${value === 1 ? one : many}`;
}

export function awardValue(award: SeasonAward) {
  if (award.source === "VOTE") return plural(award.votesCount, ["voto", "votos"]);
  if (award.statsValue == null) return "";
  const unit = UNITS[award.category];
  return unit ? plural(award.statsValue, unit) : String(award.statsValue);
}

export function leaders(rows: RankingRow[] = []) {
  const members = rows.filter((r) => !r.isGuest && r.userId && r.value > 0);
  const max = Math.max(0, ...members.map((r) => r.value));
  return members.filter((r) => r.value === max);
}

export function leaderValue(category: string, value: number) {
  return plural(value, UNITS[category]);
}

export function AwardCard({
  category,
  names,
  detail,
}: {
  category: string;
  names: string[];
  detail: string;
}) {
  return (
    <div className="rounded-xl border-2 border-baba-blue/15 bg-white p-3">
      <p className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
        {AWARD_LABEL[category] ?? category}
        {names.length > 1 && " · empate"}
      </p>
      <p className="mt-1 font-extrabold text-baba-blue">
        {names.length ? names.join(", ") : "—"}
      </p>
      {detail && <p className="text-xs font-semibold text-muted-foreground">{detail}</p>}
    </div>
  );
}

export function AwardList({
  awards,
  collapsible = false,
}: {
  awards: SeasonAward[];
  collapsible?: boolean;
}) {
  const groups = new Map<string, SeasonAward[]>();
  for (const award of awards) {
    if (award.category === AwardCategory.BEST_XI) continue;
    groups.set(award.category, [...(groups.get(award.category) ?? []), award]);
  }
  const xi = awards.filter((a) => a.category === AwardCategory.BEST_XI);

  const xiList = (
    <ul className="mt-2 grid gap-2 sm:grid-cols-2">
      {xi.map((a) => (
        <li
          key={a.id}
          className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm ring-1 ring-baba-blue/15"
        >
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-muted-foreground">
              {a.slot ? bestXiSlotLabel(a.slot) : "Melhor onze"}
            </span>
            <span className="font-bold">{a.userName}</span>
          </span>
          <span className="shrink-0 text-xs font-semibold text-muted-foreground">
            {awardValue(a)}
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-4">
      {groups.size > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {[...groups.entries()].map(([category, list]) => (
            <AwardCard
              key={category}
              category={category}
              names={list.map((a) => a.userName)}
              detail={awardValue(list[0])}
            />
          ))}
        </div>
      )}
      {xi.length > 0 &&
        (collapsible ? (
          <details className="group">
            <summary className="flex min-h-10 list-none items-center gap-1 text-sm font-extrabold text-baba-blue [&::-webkit-details-marker]:hidden">
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
              Melhor onze
            </summary>
            {xiList}
          </details>
        ) : (
          <div>
            <h4 className="text-sm font-extrabold text-baba-blue">Melhor onze</h4>
            {xiList}
          </div>
        ))}
    </div>
  );
}
