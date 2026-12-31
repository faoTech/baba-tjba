import { MatchStatus } from "@baba-tjba/shared";
import type { PublicMatch } from "./api";
import { currentMatchHref } from "./match-steps";

type HomeMatch = Pick<PublicMatch, "id" | "status" | "startsAt">;

const bahiaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia" });
const activeStages: string[] = [MatchStatus.LIVE, MatchStatus.PICKING, MatchStatus.ATTENDANCE];

export function selectHomeMatches<T extends HomeMatch>(matches: readonly T[], now: Date) {
  const today = bahiaDay.format(now);
  const time = now.getTime();
  let featured: T | null = null;
  let last: T | null = null;
  let lastTime = -Infinity;
  let bestPriority = Infinity;
  let bestDistance = Infinity;

  for (const match of matches) {
    const start = Date.parse(match.startsAt);
    if (!Number.isFinite(start) || match.status === MatchStatus.CANCELLED) continue;

    if (match.status === MatchStatus.FINALIZED || match.status === MatchStatus.FINISHED) {
      if (start <= time && start > lastTime) {
        last = match;
        lastTime = start;
      }
      continue;
    }

    const stage = activeStages.indexOf(match.status);
    const activeToday = stage !== -1 && bahiaDay.format(start) === today;
    const upcoming = start >= time && (match.status === MatchStatus.DRAFT || match.status === MatchStatus.ATTENDANCE);
    if (!activeToday && !upcoming) continue;

    const priority = activeToday ? stage : activeStages.length;
    const distance = Math.abs(start - time);
    if (
      priority < bestPriority ||
      (priority === bestPriority && distance < bestDistance) ||
      (priority === bestPriority && distance === bestDistance && featured && match.id < featured.id)
    ) {
      featured = match;
      bestPriority = priority;
      bestDistance = distance;
    }
  }

  return { featured, score: featured?.status === MatchStatus.LIVE ? featured : last };
}

export function homeMatchAction({ id, status }: HomeMatch, isDiretoria: boolean) {
  if (status === MatchStatus.ATTENDANCE) {
    return {
      href: `/partidas/${id}/presenca`,
      label: isDiretoria ? "Gerenciar presença" : "Ver lista de presença",
    };
  }

  const href = currentMatchHref(id, status);
  switch (status) {
    case MatchStatus.PICKING:
      return { href, label: "Acompanhar o bate" };
    case MatchStatus.LIVE:
      return { href, label: "Acompanhar jogo" };
    case MatchStatus.FINISHED:
    case MatchStatus.FINALIZED:
      return { href, label: "Ver resultado" };
    default:
      return { href, label: "Ver partida" };
  }
}
