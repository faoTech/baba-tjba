import { MatchStatus } from '@baba-tjba/shared';
import { BadRequestException } from '@nestjs/common';
import { Match } from './entities/match.entity';
import { assertMatchWritable } from './match-write';

function matchWith(status: MatchStatus): Match {
  return { status } as Match;
}

describe('assertMatchWritable', () => {
  it('bloqueia qualquer escrita em partida encerrada', () => {
    expect(() =>
      assertMatchWritable(matchWith(MatchStatus.FINISHED), 'events'),
    ).toThrow(BadRequestException);
    expect(() =>
      assertMatchWritable(matchWith(MatchStatus.FINISHED), 'motm'),
    ).toThrow('Partida encerrada');
  });

  it('na finalizada libera súmula, voto e notas', () => {
    expect(() =>
      assertMatchWritable(matchWith(MatchStatus.FINALIZED), 'events'),
    ).not.toThrow();
    expect(() =>
      assertMatchWritable(matchWith(MatchStatus.FINALIZED), 'motm'),
    ).not.toThrow();
    expect(() =>
      assertMatchWritable(matchWith(MatchStatus.FINALIZED), 'ratings'),
    ).not.toThrow();
  });

  it('na finalizada trava presença, taxa, banner e escalação', () => {
    expect(() =>
      assertMatchWritable(matchWith(MatchStatus.FINALIZED), 'attendance'),
    ).toThrow('A presença fecha quando a partida é finalizada');
    expect(() =>
      assertMatchWritable(matchWith(MatchStatus.FINALIZED), 'guestFee'),
    ).toThrow(BadRequestException);
    expect(() =>
      assertMatchWritable(matchWith(MatchStatus.FINALIZED), 'details'),
    ).toThrow('Partida finalizada: este dado não pode mais ser alterado');
    expect(() =>
      assertMatchWritable(matchWith(MatchStatus.FINALIZED), 'lineup'),
    ).toThrow(BadRequestException);
  });
});
