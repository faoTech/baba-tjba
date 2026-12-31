import { HeartTeam } from '@baba-tjba/shared';
import {
  pickCraques,
  longestWinStreak,
  topCardPlayer,
  topScorer,
} from './bavi-highlights';

describe('longestWinStreak', () => {
  it('conta a maior sequência de vitórias do clube e zera no empate ou derrota', () => {
    const results: Array<HeartTeam | null> = [
      HeartTeam.BAHIA,
      HeartTeam.BAHIA,
      null,
      HeartTeam.BAHIA,
      HeartTeam.VITORIA,
      HeartTeam.BAHIA,
      HeartTeam.BAHIA,
      HeartTeam.BAHIA,
    ];

    expect(longestWinStreak(results, HeartTeam.BAHIA)).toBe(3);
    expect(longestWinStreak(results, HeartTeam.VITORIA)).toBe(1);
  });

  it('devolve 0 quando o clube nunca venceu', () => {
    expect(longestWinStreak([null, HeartTeam.VITORIA], HeartTeam.BAHIA)).toBe(
      0,
    );
  });
});

describe('pickCraques', () => {
  it('escolhe quem mais ganhou melhor em campo nas partidas', () => {
    const craques = pickCraques([
      { key: 'a', userId: 'a', name: 'Ana', isGuest: false, value: 1 },
      { key: 'b', userId: 'b', name: 'Bia', isGuest: false, value: 2 },
      { key: 'c', userId: 'c', name: 'Caio', isGuest: false, value: 2 },
    ]);

    expect(craques.map((row) => row.name)).toEqual(['Bia', 'Caio']);
  });

  it('fica vazio quando ninguém ganhou melhor em campo', () => {
    expect(pickCraques([])).toEqual([]);
  });
});

describe('destaques de jogadores', () => {
  it('pega o maior artilheiro e quem mais recebeu cartões', () => {
    expect(
      topScorer([
        { key: 'a', userId: 'a', name: 'Ana', isGuest: false, value: 4 },
        { key: 'b', userId: 'b', name: 'Bia', isGuest: false, value: 2 },
      ])?.name,
    ).toBe('Ana');

    expect(
      topCardPlayer([
        {
          key: 'a',
          userId: 'a',
          name: 'Ana',
          isGuest: false,
          yellow: 1,
          red: 0,
          blue: 0,
          total: 1,
        },
        {
          key: 'b',
          userId: 'b',
          name: 'Bia',
          isGuest: false,
          yellow: 2,
          red: 1,
          blue: 0,
          total: 3,
        },
      ])?.name,
    ).toBe('Bia');
  });
});
