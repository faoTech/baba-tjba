import { HeartTeam, MatchStatus, MatchType, TeamColor } from '@baba-tjba/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventsService } from '../matches/events.service';
import { Match } from '../matches/entities/match.entity';
import { SeasonsService } from '../matches/seasons.service';
import { BaviEdition } from './entities/bavi-edition.entity';

export type PublicBaviEdition = {
  id: string;
  seasonId: string;
  matchId: string;
  bahiaScore: number;
  vitoriaScore: number;
  winner: HeartTeam | null;
  editionNumber: number;
  matchTitle: string | null;
  startsAt: Date | null;
  matchStatus: MatchStatus | null;
};

export type BaviStandings = {
  year: number;
  bahiaWins: number;
  vitoriaWins: number;
  bahiaGoals: number;
  vitoriaGoals: number;
  leader: HeartTeam | null;
  editions: PublicBaviEdition[];
};

@Injectable()
export class BaviService {
  constructor(
    @InjectRepository(BaviEdition)
    private readonly editionsRepo: Repository<BaviEdition>,
    @InjectRepository(Match)
    private readonly matchesRepo: Repository<Match>,
    private readonly seasonsService: SeasonsService,
    private readonly eventsService: EventsService,
  ) {}

  private toPublic(edition: BaviEdition): PublicBaviEdition {
    return {
      id: edition.id,
      seasonId: edition.seasonId,
      matchId: edition.matchId,
      bahiaScore: edition.bahiaScore,
      vitoriaScore: edition.vitoriaScore,
      winner: edition.winner,
      editionNumber: edition.editionNumber,
      matchTitle: edition.match?.title ?? null,
      startsAt: edition.match?.startsAt ?? null,
      matchStatus: edition.match?.status ?? null,
    };
  }

  private winnerFromScores(
    bahia: number,
    vitoria: number,
  ): HeartTeam | null {
    if (bahia > vitoria) return HeartTeam.BAHIA;
    if (vitoria > bahia) return HeartTeam.VITORIA;
    return null;
  }

  async listByYear(year: number): Promise<PublicBaviEdition[]> {
    const season = await this.seasonsService.ensureYear(year);
    const editions = await this.editionsRepo.find({
      where: { seasonId: season.id },
      relations: { match: true },
      order: { editionNumber: 'ASC' },
    });
    return editions.map((e) => this.toPublic(e));
  }

  async standings(year?: number): Promise<BaviStandings> {
    const y = year ?? new Date().getFullYear();
    await this.syncFinishedMatches(y);
    const editions = await this.listByYear(y);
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
}
