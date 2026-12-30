import { MatchStatus } from '@baba-tjba/shared';
import { BadRequestException } from '@nestjs/common';
import { Match } from './entities/match.entity';

export type MatchWriteScope =
  | 'details'
  | 'attendance'
  | 'guestFee'
  | 'lineup'
  | 'events'
  | 'motm'
  | 'ratings'
  | 'lifecycle';

const FINALIZED_OPEN: MatchWriteScope[] = ['events', 'motm', 'ratings'];

export function assertMatchWritable(
  match: Match,
  scope: MatchWriteScope,
): void {
  if (match.status === MatchStatus.CANCELLED) {
    throw new BadRequestException('Partida cancelada');
  }
  if (match.status === MatchStatus.FINISHED) {
    throw new BadRequestException('Partida encerrada');
  }
  if (
    match.status === MatchStatus.FINALIZED &&
    !FINALIZED_OPEN.includes(scope)
  ) {
    throw new BadRequestException(
      scope === 'attendance' || scope === 'guestFee'
        ? 'A presença fecha quando a partida é finalizada'
        : 'Partida finalizada: este dado não pode mais ser alterado',
    );
  }
}

export function isMatchClosed(status: MatchStatus | string | null | undefined) {
  return status === MatchStatus.FINISHED;
}

export function isMatchFinalized(
  status: MatchStatus | string | null | undefined,
) {
  return status === MatchStatus.FINALIZED;
}
