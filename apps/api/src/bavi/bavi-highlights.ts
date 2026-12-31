import { HeartTeam } from '@baba-tjba/shared';

export type HighlightPlayer = {
  key: string;
  userId: string | null;
  name: string;
  isGuest: boolean;
  value: number;
};

export type HighlightCards = {
  key: string;
  userId: string | null;
  name: string;
  isGuest: boolean;
  yellow: number;
  red: number;
  blue: number;
  total: number;
};

export function longestWinStreak(
  results: Array<HeartTeam | null>,
  club: HeartTeam,
): number {
  let best = 0;
  let current = 0;
  for (const winner of results) {
    if (winner === club) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 0;
    }
  }
  return best;
}

export function pickCraques(motm: HighlightPlayer[]): HighlightPlayer[] {
  if (motm.length === 0) return [];
  const max = Math.max(...motm.map((row) => row.value));
  if (max <= 0) return [];
  return motm
    .filter((row) => row.value === max)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function topScorer(scorers: HighlightPlayer[]): HighlightPlayer | null {
  if (scorers.length === 0) return null;
  return [...scorers].sort(
    (a, b) => b.value - a.value || a.name.localeCompare(b.name),
  )[0];
}

export function topCardPlayer(cards: HighlightCards[]): HighlightCards | null {
  if (cards.length === 0) return null;
  return [...cards].sort(
    (a, b) => b.total - a.total || a.name.localeCompare(b.name),
  )[0];
}
