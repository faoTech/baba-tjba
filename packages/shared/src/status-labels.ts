import { MatchStatus, VotingStatus } from './enums';

export const MATCH_STATUS_LABELS_PT: Record<MatchStatus, string> = {
  [MatchStatus.DRAFT]: 'Confirmada',
  [MatchStatus.ATTENDANCE]: 'Presença',
  [MatchStatus.PICKING]: 'Bate de times',
  [MatchStatus.LIVE]: 'Ao vivo',
  [MatchStatus.FINALIZED]: 'Finalizada',
  [MatchStatus.FINISHED]: 'Encerrada',
  [MatchStatus.CANCELLED]: 'Cancelada',
};

export const VOTING_STATUS_LABELS_PT: Record<VotingStatus, string> = {
  [VotingStatus.DRAFT]: 'Rascunho',
  [VotingStatus.OPEN]: 'Aberta',
  [VotingStatus.CLOSED]: 'Encerrada',
};

export function matchStatusLabel(status: string): string {
  return MATCH_STATUS_LABELS_PT[status as MatchStatus] ?? status;
}

export function votingStatusLabel(status: string): string {
  return VOTING_STATUS_LABELS_PT[status as VotingStatus] ?? status;
}
