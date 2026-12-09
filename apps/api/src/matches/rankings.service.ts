import { MatchEventType, MatchStatus } from '@baba-tjba/shared';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MatchEvent } from './entities/match-event.entity';
import { Match } from './entities/match.entity';
import { PlayerRating } from './entities/player-rating.entity';
import { Attendance } from './entities/attendance.entity';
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
    @InjectRepository(PlayerRating)
    private readonly ratingsRepo: Repository<PlayerRating>,
    @InjectRepository(Match)
    private readonly matchesRepo: Repository<Match>,
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    private readonly seasonsService: SeasonsService,
  ) {}

  private async seasonMatchIds(year: number): Promise<string[]> {
    const season = await this.seasonsService.ensureYear(year);
    const matches = await this.matchesRepo.find({
      where: [
        { seasonId: season.id, status: MatchStatus.FINISHED },
        { seasonId: season.id, status: MatchStatus.LIVE },
      ],
      select: { id: true },
    });
    return matches.map((m) => m.id);
  }

  async goalsAssists(
    year: number,
    type: MatchEventType.GOAL | MatchEventType.ASSIST,
  ): Promise<RankingRow[]> {
    const matchIds = await this.seasonMatchIds(year);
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

  async ratings(year: number): Promise<RankingRow[]> {
    const matchIds = await this.seasonMatchIds(year);
    if (!matchIds.length) return [];

    const ratings = await this.ratingsRepo
      .createQueryBuilder('r')
      .where('r.match_id IN (:...matchIds)', { matchIds })
      .getMany();

    const attendanceIds = [...new Set(ratings.map((r) => r.attendanceId))];
    const attendances = attendanceIds.length
      ? await this.attendanceRepo
          .createQueryBuilder('a')
          .leftJoinAndSelect('a.user', 'user')
          .leftJoinAndSelect('a.guest', 'guest')
          .where('a.id IN (:...ids)', { ids: attendanceIds })
          .getMany()
      : [];
    const attMap = new Map(attendances.map((a) => [a.id, a]));

    const agg = new Map<
      string,
      {
        userId: string | null;
        name: string;
        isGuest: boolean;
        sum: number;
        matches: number;
      }
    >();

    for (const r of ratings) {
      const att = attMap.get(r.attendanceId);
      const isGuest = Boolean(att?.guestId);
      const userId = att?.userId ?? null;
      const name = isGuest
        ? (att?.guest?.name ?? 'Convidado')
        : (att?.user?.name ?? 'Jogador');
      const key = userId ?? `guest:${att?.guestId ?? r.attendanceId}`;
      const prev = agg.get(key);
      const value = Number(r.rating);
      if (prev) {
        prev.sum += value;
        prev.matches += 1;
      } else {
        agg.set(key, { userId, name, isGuest, sum: value, matches: 1 });
      }
    }

    return [...agg.entries()]
      .map(([key, row]) => ({
        key,
        userId: row.userId,
        name: row.name,
        isGuest: row.isGuest,
        value: Math.round((row.sum / row.matches) * 10) / 10,
        matches: row.matches,
      }))
      .sort((a, b) => b.value - a.value || (b.matches ?? 0) - (a.matches ?? 0));
  }

  async overview(year?: number) {
    const y = year ?? new Date().getFullYear();
    const [goals, assists, ratings] = await Promise.all([
      this.goalsAssists(y, MatchEventType.GOAL),
      this.goalsAssists(y, MatchEventType.ASSIST),
      this.ratings(y),
    ]);
    return { year: y, goals, assists, ratings };
  }
}
