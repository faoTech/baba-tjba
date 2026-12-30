import { MatchEventType, MatchStatus, UserRole } from '@baba-tjba/shared';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { MatchEvent } from './entities/match-event.entity';
import { Match } from './entities/match.entity';
import { Attendance } from './entities/attendance.entity';
import { MatchPlayer } from './entities/match-player.entity';
import { MotmService } from './motm.service';
import { SeasonsService } from './seasons.service';

export type RankingRow = {
  key: string;
  userId: string | null;
  name: string;
  isGuest: boolean;
  value: number;
  matches?: number;
};

export type FairPlayCandidate = {
  userId: string;
  name: string;
  cards: number;
  matches: number;
};

@Injectable()
export class RankingsService {
  constructor(
    @InjectRepository(MatchEvent)
    private readonly eventsRepo: Repository<MatchEvent>,
    @InjectRepository(Match)
    private readonly matchesRepo: Repository<Match>,
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    private readonly seasonsService: SeasonsService,
    private readonly motmService: MotmService,
  ) {}

  private async seasonMatchIds(
    year: number,
    statuses: MatchStatus[],
  ): Promise<string[]> {
    const season = await this.seasonsService.findByYear(year);
    if (!season) return [];
    const matches = await this.matchesRepo.find({
      where: statuses.map((status) => ({ seasonId: season.id, status })),
      select: { id: true },
    });
    return matches.map((m) => m.id);
  }

  async goalsAssists(
    year: number,
    type: MatchEventType.GOAL | MatchEventType.ASSIST,
  ): Promise<RankingRow[]> {
    const matchIds = await this.seasonMatchIds(year, [
      MatchStatus.FINISHED,
      MatchStatus.FINALIZED,
      MatchStatus.LIVE,
    ]);
    if (!matchIds.length) return [];

    const events = await this.eventsRepo
      .createQueryBuilder('e')
      .where('e.match_id IN (:...matchIds)', { matchIds })
      .andWhere('e.type = :type', { type })
      .getMany();

    const attendanceIds = [...new Set(events.map((e) => e.attendanceId))];
    const attendances = attendanceIds.length
      ? await this.attendanceRepo
          .createQueryBuilder('a')
          .leftJoinAndSelect('a.user', 'user')
          .leftJoinAndSelect('a.guest', 'guest')
          .where('a.id IN (:...ids)', { ids: attendanceIds })
          .getMany()
      : [];
    const attMap = new Map(attendances.map((a) => [a.id, a]));

    const counts = new Map<
      string,
      { userId: string | null; name: string; isGuest: boolean; value: number }
    >();

    for (const event of events) {
      const att = attMap.get(event.attendanceId);
      const isGuest = Boolean(att?.guestId);
      const userId = att?.userId ?? null;
      const name = isGuest
        ? (att?.guest?.name ?? 'Convidado')
        : (att?.user?.name ?? 'Jogador');
      const key = userId ?? `guest:${att?.guestId ?? event.attendanceId}`;
      const prev = counts.get(key);
      if (prev) prev.value += 1;
      else counts.set(key, { userId, name, isGuest, value: 1 });
    }

    return [...counts.entries()]
      .map(([key, row]) => ({ key, ...row }))
      .sort((a, b) => b.value - a.value);
  }

  async motm(year: number): Promise<RankingRow[]> {
    const matchIds = await this.seasonMatchIds(year, [MatchStatus.FINISHED]);
    if (!matchIds.length) return [];

    const winnersByMatch = await this.motmService.winnersByMatchIds(matchIds);
    const counts = new Map<
      string,
      { userId: string | null; name: string; isGuest: boolean; value: number }
    >();

    for (const winners of winnersByMatch.values()) {
      for (const winner of winners) {
        const isGuest = winner.kind === 'GUEST';
        const key =
          winner.userId ?? `guest:${winner.guestId ?? winner.attendanceId}`;
        const prev = counts.get(key);
        if (prev) prev.value += 1;
        else {
          counts.set(key, {
            userId: winner.userId,
            name: winner.playerName,
            isGuest,
            value: 1,
          });
        }
      }
    }

    return [...counts.entries()]
      .map(([key, row]) => ({ key, ...row }))
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  }

  /** Vitórias como capitão em partidas encerradas; empates não pontuam. */
  async captains(year: number): Promise<RankingRow[]> {
    const season = await this.seasonsService.findByYear(year);
    if (!season) return [];
    const matches = await this.matchesRepo.find({
      where: { seasonId: season.id, status: MatchStatus.FINISHED },
      relations: { blueCaptain: true, yellowCaptain: true },
    });
    if (!matches.length) return [];

    const goals = await this.eventsRepo.find({
      where: {
        matchId: In(matches.map((m) => m.id)),
        type: MatchEventType.GOAL,
      },
      select: { id: true, matchId: true, team: true },
    });
    const goalsByMatch = new Map<string, MatchEvent[]>();
    for (const goal of goals) {
      const list = goalsByMatch.get(goal.matchId) ?? [];
      list.push(goal);
      goalsByMatch.set(goal.matchId, list);
    }

    const rows = new Map<string, RankingRow>();
    for (const match of matches) {
      const matchGoals = goalsByMatch.get(match.id) ?? [];
      const diff =
        matchGoals.filter((g) => g.team === match.blueTeamColor).length -
        matchGoals.filter((g) => g.team === match.yellowTeamColor).length;
      const sides = [
        { captain: match.blueCaptain, won: diff > 0 },
        { captain: match.yellowCaptain, won: diff < 0 },
      ];
      for (const { captain, won } of sides) {
        if (!captain) continue;
        const row = rows.get(captain.id) ?? {
          key: captain.id,
          userId: captain.id,
          name: captain.name,
          isGuest: false,
          value: 0,
          matches: 0,
        };
        row.matches = (row.matches ?? 0) + 1;
        if (won) row.value += 1;
        rows.set(captain.id, row);
      }
    }

    return [...rows.values()]
      .filter((row) => row.value > 0)
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  }

  /** Jogadores escalados na temporada com o menor número de cartões. */
  async fairPlayCandidates(year: number): Promise<FairPlayCandidate[]> {
    const matchIds = await this.seasonMatchIds(year, [MatchStatus.FINISHED]);
    if (!matchIds.length) return [];

    const [lineups, cards] = await Promise.all([
      this.matchesRepo.manager.find(MatchPlayer, {
        where: { matchId: In(matchIds) },
        select: { id: true, attendanceId: true },
      }),
      this.eventsRepo.find({
        where: {
          matchId: In(matchIds),
          type: In([
            MatchEventType.YELLOW_CARD,
            MatchEventType.RED_CARD,
            MatchEventType.BLUE_CARD,
          ]),
        },
        select: { id: true, attendanceId: true },
      }),
    ]);
    if (!lineups.length) return [];

    const attendances = await this.attendanceRepo.find({
      where: { id: In(lineups.map((l) => l.attendanceId)) },
      relations: { user: true },
    });
    const cardsByAttendance = new Map<string, number>();
    for (const card of cards) {
      cardsByAttendance.set(
        card.attendanceId,
        (cardsByAttendance.get(card.attendanceId) ?? 0) + 1,
      );
    }

    const rows = new Map<string, FairPlayCandidate>();
    for (const { id, user } of attendances) {
      if (!user?.active || user.role === UserRole.SOCIO_TORCEDOR) continue;
      const row = rows.get(user.id) ?? {
        userId: user.id,
        name: user.name,
        cards: 0,
        matches: 0,
      };
      row.matches += 1;
      row.cards += cardsByAttendance.get(id) ?? 0;
      rows.set(user.id, row);
    }

    const all = [...rows.values()];
    const min = Math.min(...all.map((r) => r.cards));
    return all
      .filter((r) => r.cards === min)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async overview(year?: number) {
    const y = year ?? new Date().getFullYear();
    const [goals, assists, motm, captains] = await Promise.all([
      this.goalsAssists(y, MatchEventType.GOAL),
      this.goalsAssists(y, MatchEventType.ASSIST),
      this.motm(y),
      this.captains(y),
    ]);
    return { year: y, goals, assists, motm, captains };
  }
}
