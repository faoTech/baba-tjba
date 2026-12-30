import { MatchEventType } from './enums';

export const MATCH_EVENT_LABELS_PT: Record<MatchEventType, string> = {
  [MatchEventType.GOAL]: 'Gol',
  [MatchEventType.ASSIST]: 'Assistência',
  [MatchEventType.YELLOW_CARD]: 'Cartão amarelo',
  [MatchEventType.RED_CARD]: 'Cartão vermelho',
  [MatchEventType.BLUE_CARD]: 'Cartão azul',
};

export function matchEventLabel(type: string): string {
  return MATCH_EVENT_LABELS_PT[type as MatchEventType] ?? type;
}
