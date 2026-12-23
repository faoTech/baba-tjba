import { MatchEventType, MatchStatus } from '@baba-tjba/shared';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MatchEvent } from './entities/match-event.entity';
import { Match } from './entities/match.entity';
import { Attendance } from './entities/attendance.entity';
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
    const season = await this.seasonsService.ensureYear(year);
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

  async overview(year?: number) {
    const y = year ?? new Date().getFullYear();
    const [goals, assists, motm] = await Promise.all([
      this.goalsAssists(y, MatchEventType.GOAL),
      this.goalsAssists(y, MatchEventType.ASSIST),
      this.motm(y),
    ]);
    return { year: y, goals, assists, motm };
  }
}
