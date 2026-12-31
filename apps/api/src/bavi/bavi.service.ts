import {
  HeartTeam,
  MatchEventType,
  MatchStatus,
  MatchType,
  TeamColor,
} from '@baba-tjba/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Attendance } from '../matches/entities/attendance.entity';
import { MatchEvent } from '../matches/entities/match-event.entity';
import { MatchPlayer } from '../matches/entities/match-player.entity';
import { Match } from '../matches/entities/match.entity';
import { EventsService } from '../matches/events.service';
import { MotmService } from '../matches/motm.service';
import { SeasonsService } from '../matches/seasons.service';
import {
  longestWinStreak,
  pickCraques,
  topCardPlayer,
  topScorer,
} from './bavi-highlights';
import { BaviEdition } from './entities/bavi-edition.entity';

export type BaviScope = number | 'all';

export type PublicBaviEdition = {
  id: string;
  seasonId: string;
  matchId: string;
  year: number | null;
  bahiaScore: number;
  vitoriaScore: number;
  winner: HeartTeam | null;
  editionNumber: number;
  matchTitle: string | null;
  startsAt: Date | null;
  matchStatus: MatchStatus | null;
};

export type BaviStandings = {
  year: number | null;
  bahiaWins: number;
  vitoriaWins: number;
  bahiaGoals: number;
  vitoriaGoals: number;
  leader: HeartTeam | null;
  editions: PublicBaviEdition[];
};

export type BaviClubStats = {
  club: HeartTeam;
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  goalsPerMatch: number;
  cleanSheets: number;
  yellowCards: number;
  redCards: number;
  blueCards: number;
  longestWinStreak: number;
  biggestWin: {
    matchId: string;
    editionNumber: number;
    goalsFor: number;
    goalsAgainst: number;
  } | null;
};

export type BaviPlayerStat = {
  key: string;
  userId: string | null;
  name: string;
  isGuest: boolean;
  value: number;
};

export type BaviPlayerCards = {
  key: string;
  userId: string | null;
  name: string;
  isGuest: boolean;
  yellow: number;
  red: number;
  blue: number;
  total: number;
};

export type BaviEditionGoal = {
  playerName: string;
  assistName: string | null;
  team: HeartTeam;
  minute: number | null;
};

export type BaviEditionStats = {
  matchId: string;
  year: number | null;
  editionNumber: number;
  matchTitle: string | null;
  startsAt: Date | null;
  bahiaScore: number;
  vitoriaScore: number;
  winner: HeartTeam | null;
  goals: BaviEditionGoal[];
};

export type BaviBiggestPlacar = {
  matchId: string;
  year: number | null;
  editionNumber: number;
  bahiaScore: number;
  vitoriaScore: number;
  winner: HeartTeam | null;
};

export type BaviStats = {
  year: number | null;
  matches: number;
  bahia: BaviClubStats;
  vitoria: BaviClubStats;
  scorers: BaviPlayerStat[];
  assists: BaviPlayerStat[];
  cards: BaviPlayerCards[];
  motm: BaviPlayerStat[];
  craques: BaviPlayerStat[];
  captains: BaviPlayerStat[];
  appearances: BaviPlayerStat[];
  editions: BaviEditionStats[];
  highlights: {
    topScorer: BaviPlayerStat | null;
    topCards: BaviPlayerCards | null;
    craques: BaviPlayerStat[];
    biggestPlacar: BaviBiggestPlacar | null;
  };
};

@Injectable()
export class BaviService {
  constructor(
    @InjectRepository(BaviEdition)
    private readonly editionsRepo: Repository<BaviEdition>,
    @InjectRepository(Match)
    private readonly matchesRepo: Repository<Match>,
    @InjectRepository(MatchEvent)
    private readonly eventsRepo: Repository<MatchEvent>,
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    @InjectRepository(MatchPlayer)
    private readonly playersRepo: Repository<MatchPlayer>,
    private readonly seasonsService: SeasonsService,
    private readonly eventsService: EventsService,
    private readonly motmService: MotmService,
  ) {}

  private toPublic(edition: BaviEdition): PublicBaviEdition {
    return {
      id: edition.id,
      seasonId: edition.seasonId,
      matchId: edition.matchId,
      year:
        edition.season?.year ?? edition.match?.startsAt?.getFullYear() ?? null,
      bahiaScore: edition.bahiaScore,
      vitoriaScore: edition.vitoriaScore,
      winner: edition.winner,
      editionNumber: edition.editionNumber,
      matchTitle: edition.match?.title ?? null,
      startsAt: edition.match?.startsAt ?? null,
      matchStatus: edition.match?.status ?? null,
    };
  }

  private sortEditions(editions: BaviEdition[]): BaviEdition[] {
    return [...editions].sort((a, b) => {
      const ta = a.match?.startsAt ? new Date(a.match.startsAt).getTime() : 0;
      const tb = b.match?.startsAt ? new Date(b.match.startsAt).getTime() : 0;
      if (ta !== tb) return ta - tb;
      return a.editionNumber - b.editionNumber;
    });
  }

  private isFinishedEdition(edition: BaviEdition): boolean {
    return Boolean(
      edition.match &&
      (edition.match.status === MatchStatus.FINISHED ||
        edition.match.status === MatchStatus.FINALIZED),
    );
  }

  private async loadEditions(
    scope: BaviScope | undefined,
    withCaptains: boolean,
  ): Promise<{ year: number | null; editions: BaviEdition[] }> {
    if (scope === 'all') {
      await this.syncAllFinishedMatches();
      const editions = await this.editionsRepo.find({
        relations: withCaptains
          ? {
              match: { blueCaptain: true, yellowCaptain: true },
              season: true,
            }
          : { match: true, season: true },
      });
      return { year: null, editions: this.sortEditions(editions) };
    }

    const year = scope ?? new Date().getFullYear();
    await this.syncFinishedMatches(year);
    const season = await this.seasonsService.ensureYear(year);
    const editions = await this.editionsRepo.find({
      where: { seasonId: season.id },
      relations: withCaptains
        ? {
            match: { blueCaptain: true, yellowCaptain: true },
            season: true,
          }
        : { match: true, season: true },
      order: { editionNumber: 'ASC' },
    });
    return { year, editions };
  }

  private winnerFromScores(bahia: number, vitoria: number): HeartTeam | null {
    if (bahia > vitoria) return HeartTeam.BAHIA;
    if (vitoria > bahia) return HeartTeam.VITORIA;
    return null;
  }

  async listByYear(year: number): Promise<PublicBaviEdition[]> {
    const season = await this.seasonsService.ensureYear(year);
    const editions = await this.editionsRepo.find({
      where: { seasonId: season.id },
      relations: { match: true, season: true },
      order: { editionNumber: 'ASC' },
    });
    return editions.map((e) => this.toPublic(e));
  }

  async standings(year?: BaviScope): Promise<BaviStandings> {
    const { year: y, editions: loaded } = await this.loadEditions(year, false);
    const editions = loaded.map((edition) => this.toPublic(edition));
    let bahiaWins = 0;
    let vitoriaWins = 0;
    let bahiaGoals = 0;
    let vitoriaGoals = 0;

    for (const e of editions) {
      bahiaGoals += e.bahiaScore;
      vitoriaGoals += e.vitoriaScore;
      if (e.winner === HeartTeam.BAHIA) bahiaWins += 1;
      if (e.winner === HeartTeam.VITORIA) vitoriaWins += 1;
    }

    let leader: HeartTeam | null = null;
    if (bahiaWins > vitoriaWins) leader = HeartTeam.BAHIA;
    else if (vitoriaWins > bahiaWins) leader = HeartTeam.VITORIA;
    else if (bahiaGoals > vitoriaGoals) leader = HeartTeam.BAHIA;
    else if (vitoriaGoals > bahiaGoals) leader = HeartTeam.VITORIA;

    return {
      year: y,
      bahiaWins,
      vitoriaWins,
      bahiaGoals,
      vitoriaGoals,
      leader,
      editions,
    };
  }

  async syncFromMatch(matchId: string): Promise<PublicBaviEdition> {
    const match = await this.matchesRepo.findOne({ where: { id: matchId } });
    if (!match) throw new NotFoundException('Partida não encontrada');
    if (match.type !== MatchType.BAVI) {
      throw new BadRequestException('Partida não é do tipo BAVI');
    }
    if (
      match.status !== MatchStatus.FINISHED &&
      match.status !== MatchStatus.FINALIZED &&
      match.status !== MatchStatus.LIVE
    ) {
      throw new BadRequestException(
        'Sincronize BaVi com partida ao vivo, finalizada ou encerrada',
      );
    }

    const edition = await this.editionsRepo.findOne({
      where: { matchId },
      relations: { match: true },
    });

    if (match.status === MatchStatus.FINISHED && edition) {
      return this.toPublic(edition);
    }

    // Ensure team colors are Bahia/Vitoria
    if (
      match.status !== MatchStatus.FINISHED &&
      match.blueTeamColor !== TeamColor.BAHIA &&
      match.yellowTeamColor !== TeamColor.BAHIA
    ) {
      match.blueTeamColor = TeamColor.BAHIA;
      match.yellowTeamColor = TeamColor.VITORIA;
      await this.matchesRepo.save(match);
    }

    const board = await this.eventsService.scoreboard(matchId);
    const bahiaIsBlue = match.blueTeamColor === TeamColor.BAHIA;
    const bahiaScore = bahiaIsBlue ? board.blueScore : board.yellowScore;
    const vitoriaScore = bahiaIsBlue ? board.yellowScore : board.blueScore;

    let nextEdition = edition;

    if (!nextEdition) {
      const season = await this.seasonsService.ensureYear(
        match.startsAt.getFullYear(),
      );
      const count = await this.editionsRepo.count({
        where: { seasonId: season.id },
      });
      nextEdition = this.editionsRepo.create({
        seasonId: season.id,
        matchId,
        bahiaScore,
        vitoriaScore,
        winner: this.winnerFromScores(bahiaScore, vitoriaScore),
        editionNumber: count + 1,
      });
    } else {
      nextEdition.bahiaScore = bahiaScore;
      nextEdition.vitoriaScore = vitoriaScore;
      nextEdition.winner = this.winnerFromScores(bahiaScore, vitoriaScore);
    }

    const saved = await this.editionsRepo.save(nextEdition);
    const full = await this.editionsRepo.findOne({
      where: { id: saved.id },
      relations: { match: true },
    });
    return this.toPublic(full!);
  }

  async listBaviMatches(year: number): Promise<Match[]> {
    const season = await this.seasonsService.ensureYear(year);
    return this.matchesRepo.find({
      where: { seasonId: season.id, type: MatchType.BAVI },
      order: { startsAt: 'DESC' },
    });
  }

  private async syncFinishedMatches(year: number): Promise<void> {
    const matches = await this.listBaviMatches(year);
    await this.syncMatches(matches);
  }

  private async syncAllFinishedMatches(): Promise<void> {
    const matches = await this.matchesRepo.find({
      where: { type: MatchType.BAVI },
    });
    await this.syncMatches(matches);
  }

  private async syncMatches(matches: Match[]): Promise<void> {
    for (const match of matches) {
      if (
        match.status !== MatchStatus.FINISHED &&
        match.status !== MatchStatus.FINALIZED
      ) {
        continue;
      }
      try {
        await this.syncFromMatch(match.id);
      } catch {
        // Keep standings available even if one finished match cannot sync.
      }
    }
  }

  async stats(year?: BaviScope): Promise<BaviStats> {
    const { year: y, editions } = await this.loadEditions(year, true);
    const finished = this.sortEditions(
      editions.filter((edition) => this.isFinishedEdition(edition)),
    );
    const matchIds = finished.map((edition) => edition.matchId);

    const emptyClub = (club: HeartTeam): BaviClubStats => ({
      club,
      matches: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      goalsPerMatch: 0,
      cleanSheets: 0,
      yellowCards: 0,
      redCards: 0,
      blueCards: 0,
      longestWinStreak: 0,
      biggestWin: null,
    });

    const emptyHighlights = {
      topScorer: null,
      topCards: null,
      craques: [] as BaviPlayerStat[],
      biggestPlacar: null,
    };

    if (matchIds.length === 0) {
      return {
        year: y,
        matches: 0,
        bahia: emptyClub(HeartTeam.BAHIA),
        vitoria: emptyClub(HeartTeam.VITORIA),
        scorers: [],
        assists: [],
        cards: [],
        motm: [],
        craques: [],
        captains: [],
        appearances: [],
        editions: [],
        highlights: emptyHighlights,
      };
    }

    const [events, lineups, winnersByMatch] = await Promise.all([
      this.eventsRepo.find({ where: { matchId: In(matchIds) } }),
      this.playersRepo.find({ where: { matchId: In(matchIds) } }),
      this.motmService.winnersByMatchIds(matchIds),
    ]);

    const attendanceIds = [
      ...new Set([
        ...events.map((event) => event.attendanceId),
        ...events
          .map((event) => event.relatedAttendanceId)
          .filter((id): id is string => Boolean(id)),
        ...lineups.map((row) => row.attendanceId),
      ]),
    ];
    const attendances = attendanceIds.length
      ? await this.attendanceRepo.find({
          where: { id: In(attendanceIds) },
          relations: { user: true, guest: true },
        })
      : [];
    const attendanceById = new Map(attendances.map((row) => [row.id, row]));

    const bahia = emptyClub(HeartTeam.BAHIA);
    const vitoria = emptyClub(HeartTeam.VITORIA);
    const scorers = new Map<string, BaviPlayerStat>();
    const assists = new Map<string, BaviPlayerStat>();
    const cards = new Map<string, BaviPlayerCards>();
    const motm = new Map<string, BaviPlayerStat>();
    const captains = new Map<string, BaviPlayerStat>();
    const appearances = new Map<string, BaviPlayerStat>();
    const editionStats: BaviEditionStats[] = [];

    const eventsByMatch = new Map<string, MatchEvent[]>();
    for (const event of events) {
      const list = eventsByMatch.get(event.matchId) ?? [];
      list.push(event);
      eventsByMatch.set(event.matchId, list);
    }

    for (const edition of finished) {
      const match = edition.match;
      const matchEvents = eventsByMatch.get(match.id) ?? [];
      const bahiaIsBlue = match.blueTeamColor === TeamColor.BAHIA;
      const bahiaColor = bahiaIsBlue
        ? match.blueTeamColor
        : match.yellowTeamColor;
      const vitoriaColor = bahiaIsBlue
        ? match.yellowTeamColor
        : match.blueTeamColor;
      const goals = matchEvents.filter(
        (event) => event.type === MatchEventType.GOAL,
      );
      const bahiaScore = goals.filter(
        (goal) => goal.team === bahiaColor,
      ).length;
      const vitoriaScore = goals.filter(
        (goal) => goal.team === vitoriaColor,
      ).length;
      const winner = this.winnerFromScores(bahiaScore, vitoriaScore);

      this.applyClubResult(bahia, bahiaScore, vitoriaScore, edition);
      this.applyClubResult(vitoria, vitoriaScore, bahiaScore, edition);

      for (const event of matchEvents) {
        const club = this.clubForTeam(match, event.team);
        if (event.type === MatchEventType.YELLOW_CARD) {
          this.clubStats(club, bahia, vitoria).yellowCards += 1;
          this.bumpCard(
            cards,
            attendanceById.get(event.attendanceId),
            'yellow',
          );
        } else if (event.type === MatchEventType.RED_CARD) {
          this.clubStats(club, bahia, vitoria).redCards += 1;
          this.bumpCard(cards, attendanceById.get(event.attendanceId), 'red');
        } else if (event.type === MatchEventType.BLUE_CARD) {
          this.clubStats(club, bahia, vitoria).blueCards += 1;
          this.bumpCard(cards, attendanceById.get(event.attendanceId), 'blue');
        } else if (event.type === MatchEventType.GOAL) {
          this.bumpCount(scorers, attendanceById.get(event.attendanceId));
          if (event.relatedAttendanceId) {
            this.bumpCount(
              assists,
              attendanceById.get(event.relatedAttendanceId),
            );
          }
        } else if (event.type === MatchEventType.ASSIST) {
          const alreadyFromGoal = goals.some(
            (goal) => goal.relatedAttendanceId === event.attendanceId,
          );
          if (!alreadyFromGoal) {
            this.bumpCount(assists, attendanceById.get(event.attendanceId));
          }
        }
      }

      if (winner) {
        const captain =
          winner === HeartTeam.BAHIA
            ? bahiaIsBlue
              ? match.blueCaptain
              : match.yellowCaptain
            : bahiaIsBlue
              ? match.yellowCaptain
              : match.blueCaptain;
        if (captain) {
          this.bumpNamed(captains, {
            key: captain.id,
            userId: captain.id,
            name: captain.name,
            isGuest: false,
          });
        }
      }

      for (const winnerRow of winnersByMatch.get(match.id) ?? []) {
        const key =
          winnerRow.userId ??
          `guest:${winnerRow.guestId ?? winnerRow.attendanceId}`;
        this.bumpNamed(motm, {
          key,
          userId: winnerRow.userId,
          name: winnerRow.playerName,
          isGuest: winnerRow.kind === 'GUEST',
        });
      }

      editionStats.push({
        matchId: match.id,
        year: edition.season?.year ?? match.startsAt?.getFullYear() ?? y,
        editionNumber: edition.editionNumber,
        matchTitle: match.title,
        startsAt: match.startsAt,
        bahiaScore,
        vitoriaScore,
        winner,
        goals: goals.map((goal) => ({
          playerName: this.attendanceName(
            attendanceById.get(goal.attendanceId),
          ),
          assistName: goal.relatedAttendanceId
            ? this.attendanceName(attendanceById.get(goal.relatedAttendanceId))
            : null,
          team: this.clubForTeam(match, goal.team),
          minute: goal.minute,
        })),
      });
    }

    for (const row of lineups) {
      this.bumpCount(appearances, attendanceById.get(row.attendanceId));
    }

    this.finalizeClub(bahia);
    this.finalizeClub(vitoria);

    const winners = editionStats.map((edition) => edition.winner);
    bahia.longestWinStreak = longestWinStreak(winners, HeartTeam.BAHIA);
    vitoria.longestWinStreak = longestWinStreak(winners, HeartTeam.VITORIA);

    const scorerRows = this.sortStats(scorers);
    const cardRows = [...cards.values()].sort(
      (a, b) => b.total - a.total || a.name.localeCompare(b.name),
    );
    const motmRows = this.sortStats(motm);
    const craques = pickCraques(motmRows);

    return {
      year: y,
      matches: finished.length,
      bahia,
      vitoria,
      scorers: scorerRows,
      assists: this.sortStats(assists),
      cards: cardRows,
      motm: motmRows,
      craques,
      captains: this.sortStats(captains),
      appearances: this.sortStats(appearances),
      editions: editionStats,
      highlights: {
        topScorer: topScorer(scorerRows),
        topCards: topCardPlayer(cardRows),
        craques,
        biggestPlacar: this.biggestPlacar(editionStats),
      },
    };
  }

  private biggestPlacar(
    editions: BaviEditionStats[],
  ): BaviBiggestPlacar | null {
    if (editions.length === 0) return null;
    const ranked = [...editions].sort((a, b) => {
      const diffA = Math.abs(a.bahiaScore - a.vitoriaScore);
      const diffB = Math.abs(b.bahiaScore - b.vitoriaScore);
      if (diffB !== diffA) return diffB - diffA;
      return b.bahiaScore + b.vitoriaScore - (a.bahiaScore + a.vitoriaScore);
    });
    const top = ranked[0];
    return {
      matchId: top.matchId,
      year: top.year,
      editionNumber: top.editionNumber,
      bahiaScore: top.bahiaScore,
      vitoriaScore: top.vitoriaScore,
      winner: top.winner,
    };
  }

  private clubForTeam(match: Match, team: TeamColor): HeartTeam {
    if (team === match.blueTeamColor) {
      return match.blueTeamColor === TeamColor.BAHIA
        ? HeartTeam.BAHIA
        : HeartTeam.VITORIA;
    }
    return match.yellowTeamColor === TeamColor.BAHIA
      ? HeartTeam.BAHIA
      : HeartTeam.VITORIA;
  }

  private clubStats(
    club: HeartTeam,
    bahia: BaviClubStats,
    vitoria: BaviClubStats,
  ): BaviClubStats {
    return club === HeartTeam.BAHIA ? bahia : vitoria;
  }

  private applyClubResult(
    club: BaviClubStats,
    goalsFor: number,
    goalsAgainst: number,
    edition: BaviEdition,
  ): void {
    club.matches += 1;
    club.goalsFor += goalsFor;
    club.goalsAgainst += goalsAgainst;
    if (goalsFor > goalsAgainst) {
      club.wins += 1;
      const diff = goalsFor - goalsAgainst;
      const current = club.biggestWin;
      const currentDiff = current
        ? current.goalsFor - current.goalsAgainst
        : -1;
      if (
        !current ||
        diff > currentDiff ||
        (diff === currentDiff && goalsFor > current.goalsFor)
      ) {
        club.biggestWin = {
          matchId: edition.matchId,
          editionNumber: edition.editionNumber,
          goalsFor,
          goalsAgainst,
        };
      }
    } else if (goalsFor < goalsAgainst) {
      club.losses += 1;
    } else {
      club.draws += 1;
    }
    if (goalsAgainst === 0) club.cleanSheets += 1;
  }

  private finalizeClub(club: BaviClubStats): void {
    club.goalDifference = club.goalsFor - club.goalsAgainst;
    club.goalsPerMatch =
      club.matches === 0
        ? 0
        : Math.round((club.goalsFor / club.matches) * 10) / 10;
  }

  private attendanceName(attendance: Attendance | undefined): string {
    if (!attendance) return 'Jogador';
    if (attendance.guestId) return attendance.guest?.name ?? 'Convidado';
    return attendance.user?.name ?? 'Jogador';
  }

  private playerIdentity(attendance: Attendance | undefined): {
    key: string;
    userId: string | null;
    name: string;
    isGuest: boolean;
  } | null {
    if (!attendance) return null;
    const isGuest = Boolean(attendance.guestId);
    return {
      key: attendance.userId ?? `guest:${attendance.guestId ?? attendance.id}`,
      userId: attendance.userId,
      name: this.attendanceName(attendance),
      isGuest,
    };
  }

  private bumpCount(
    map: Map<string, BaviPlayerStat>,
    attendance: Attendance | undefined,
  ): void {
    const identity = this.playerIdentity(attendance);
    if (!identity) return;
    this.bumpNamed(map, identity);
  }

  private bumpNamed(
    map: Map<string, BaviPlayerStat>,
    identity: {
      key: string;
      userId: string | null;
      name: string;
      isGuest: boolean;
    },
  ): void {
    const prev = map.get(identity.key);
    if (prev) prev.value += 1;
    else map.set(identity.key, { ...identity, value: 1 });
  }

  private bumpCard(
    map: Map<string, BaviPlayerCards>,
    attendance: Attendance | undefined,
    kind: 'yellow' | 'red' | 'blue',
  ): void {
    const identity = this.playerIdentity(attendance);
    if (!identity) return;
    const prev = map.get(identity.key) ?? {
      ...identity,
      yellow: 0,
      red: 0,
      blue: 0,
      total: 0,
    };
    prev[kind] += 1;
    prev.total += 1;
    map.set(identity.key, prev);
  }

  private sortStats(map: Map<string, BaviPlayerStat>): BaviPlayerStat[] {
    return [...map.values()].sort(
      (a, b) => b.value - a.value || a.name.localeCompare(b.name),
    );
  }
}
