import { MatchType, TeamColor } from '@baba-tjba/shared';
import { BadRequestException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { PlayerProfile } from '../users/entities/player-profile.entity';

type BaviMatch = {
  type: MatchType;
  blueTeamColor: TeamColor;
  yellowTeamColor: TeamColor;
};

export async function heartTeamsByUserIds(
  manager: EntityManager,
  userIds: (string | null | undefined)[],
): Promise<Map<string, string | null>> {
  const ids = userIds.filter((id): id is string => Boolean(id));
  if (!ids.length) return new Map();
  const rows = await manager.find(PlayerProfile, {
    where: { userId: In(ids) },
    select: { id: true, userId: true, heartTeam: true },
  });
  return new Map(rows.map((r) => [r.userId, r.heartTeam]));
}

/** Clube que o jogador precisa ter como time do coração para entrar no lado. */
export function requiredHeartTeam(match: BaviMatch, team: TeamColor): string {
  if (team === TeamColor.BAHIA || team === TeamColor.VITORIA) return team;
  return team === match.blueTeamColor ? TeamColor.BAHIA : TeamColor.VITORIA;
}

export async function assertBaviTeam(
  manager: EntityManager,
  match: BaviMatch,
  team: TeamColor,
  userId: string | null | undefined,
  role: 'jogador' | 'capitão' = 'jogador',
): Promise<void> {
  if (match.type !== MatchType.BAVI) return;
  const club = requiredHeartTeam(match, team);
  const teams = await heartTeamsByUserIds(manager, [userId]);
  if (!userId || teams.get(userId) !== club) {
    const name = club === 'BAHIA' ? 'Bahia' : 'Vitória';
    throw new BadRequestException(
      role === 'capitão'
        ? `O capitão do ${name} precisa ter o ${name} como time do coração`
        : `Só entra no ${name} quem tem o ${name} como time do coração`,
    );
  }
}
