import {
  AwardCategory,
  AwardSource,
  BEST_XI_SLOTS,
  UserRole,
  VotingStatus,
  isBestXiSlot,
} from '@baba-tjba/shared';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { Season } from '../matches/entities/season.entity';
import { RankingsService, type RankingRow } from '../matches/rankings.service';
import { SeasonsService } from '../matches/seasons.service';
import { UsersService } from '../users/users.service';
import { CastVoteDto } from './dto/cast-vote.dto';
import { AwardVote } from './entities/award-vote.entity';
import { SeasonAward } from './entities/season-award.entity';
import { VotingSession } from './entities/voting-session.entity';

const VOTE_CATEGORIES = [AwardCategory.FAIR_PLAY, AwardCategory.BEST_XI];

const CATEGORY_ORDER: AwardCategory[] = [
  AwardCategory.BEST_PLAYER,
  AwardCategory.BEST_CAPTAIN,
  AwardCategory.TOP_SCORER,
  AwardCategory.TOP_ASSIST,
  AwardCategory.FAIR_PLAY,
  AwardCategory.BEST_XI,
];

type AwardDraft = Pick<
  SeasonAward,
  'category' | 'slot' | 'userId' | 'source' | 'votesCount' | 'statsValue'
>;

function toPublicAward(a: SeasonAward) {
  return {
    id: a.id,
    category: a.category,
    slot: a.slot || null,
    userId: a.userId,
    userName: a.user?.name ?? '',
    source: a.source,
    votesCount: a.votesCount,
    statsValue: a.statsValue,
  };
}

function sortAwards(awards: SeasonAward[]) {
  const slots = BEST_XI_SLOTS as readonly string[];
  return [...awards]
    .sort(
      (a, b) =>
        CATEGORY_ORDER.indexOf(a.category) -
          CATEGORY_ORDER.indexOf(b.category) ||
        slots.indexOf(a.slot) - slots.indexOf(b.slot) ||
        (a.user?.name ?? '').localeCompare(b.user?.name ?? ''),
    )
    .map(toPublicAward);
}

/** Edições antigas não têm publishedAt: valem como publicadas se não foram reabertas. */
function isPublished(session: VotingSession | null, awardsCount: number) {
  if (session?.publishedAt) return true;
  return awardsCount > 0 && session?.status !== VotingStatus.OPEN;
}

function statsWinners(category: AwardCategory, rows: RankingRow[]) {
  const members = rows.filter((r) => !r.isGuest && r.userId && r.value > 0);
  const max = Math.max(0, ...members.map((r) => r.value));
  return members
    .filter((r) => r.value === max)
    .map((r): AwardDraft => ({
      category,
      slot: '',
      userId: r.userId!,
      source: AwardSource.STATS,
      votesCount: 0,
      statsValue: r.value,
    }));
}

/** Mais votado entre os candidatos elegíveis; empatados dividem o troféu. */
function fairPlayWinners(votes: AwardVote[], eligible: Set<string>) {
  const tally = new Map<string, number>();
  for (const v of votes) {
    if (v.category !== AwardCategory.FAIR_PLAY) continue;
    if (!eligible.has(v.nomineeUserId)) continue;
    tally.set(v.nomineeUserId, (tally.get(v.nomineeUserId) ?? 0) + 1);
  }
  const max = Math.max(0, ...tally.values());
  return [...tally.entries()]
    .filter(([, count]) => count === max)
    .map(([userId, count]): AwardDraft => ({
      category: AwardCategory.FAIR_PLAY,
      slot: '',
      userId,
      source: AwardSource.VOTE,
      votesCount: count,
      statsValue: null,
    }));
}

function bestXiWinners(votes: AwardVote[]) {
  const used = new Set<string>();
  const winners: AwardDraft[] = [];
  for (const slot of BEST_XI_SLOTS) {
    const tally = new Map<string, number>();
    for (const v of votes) {
      if (
        v.category !== AwardCategory.BEST_XI ||
        v.slot !== slot ||
        used.has(v.nomineeUserId)
      )
        continue;
      tally.set(v.nomineeUserId, (tally.get(v.nomineeUserId) ?? 0) + 1);
    }
    let winnerId: string | null = null;
    let max = 0;
    for (const [userId, count] of tally) {
      if (count > max) {
        max = count;
        winnerId = userId;
      }
    }
    if (!winnerId) continue;
    used.add(winnerId);
    winners.push({
      category: AwardCategory.BEST_XI,
      slot,
      userId: winnerId,
      source: AwardSource.VOTE,
      votesCount: max,
      statsValue: null,
    });
  }
  return winners;
}

@Injectable()
export class AwardsService {
  constructor(
    @InjectRepository(VotingSession)
    private readonly sessionsRepo: Repository<VotingSession>,
    @InjectRepository(AwardVote)
    private readonly votesRepo: Repository<AwardVote>,
    @InjectRepository(SeasonAward)
    private readonly awardsRepo: Repository<SeasonAward>,
    private readonly seasonsService: SeasonsService,
    private readonly usersService: UsersService,
    private readonly rankingsService: RankingsService,
  ) {}

  private findSession(seasonId: string, manager?: EntityManager) {
    const repo = manager?.getRepository(VotingSession) ?? this.sessionsRepo;
    return repo.findOne({ where: { seasonId }, order: { createdAt: 'DESC' } });
  }

  private async findSessionByYear(year: number) {
    const season = await this.seasonsService.findByYear(year);
    return season ? this.findSession(season.id) : null;
  }

  /** Serializa mudanças de estado da mesma temporada e bloqueia edições publicadas. */
  private async mutate<T>(
    year: number,
    fn: (
      manager: EntityManager,
      season: Season,
      session: VotingSession | null,
    ) => Promise<T>,
  ): Promise<T> {
    const season = await this.seasonsService.ensureYear(year);
    return this.sessionsRepo.manager.transaction(async (manager) => {
      await manager.findOne(Season, {
        where: { id: season.id },
        lock: { mode: 'pessimistic_write' },
      });
      const session = await this.findSession(season.id, manager);
      const count = await manager.count(SeasonAward, {
        where: { seasonId: season.id },
      });
      if (isPublished(session, count)) {
        throw new BadRequestException(
          'Os prêmios desta temporada já foram publicados',
        );
      }
      return fn(manager, season, session);
    });
  }

  async getSession(year?: number) {
    const y = year ?? new Date().getFullYear();
    const season = await this.seasonsService.findByYear(y);
    const session = season ? await this.findSession(season.id) : null;
    const awards = season
      ? await this.awardsRepo.find({
          where: { seasonId: season.id },
          relations: { user: true },
        })
      : [];
    const published = isPublished(session, awards.length);
    return {
      year: y,
      session: {
        id: session?.id ?? null,
        status: session?.status ?? VotingStatus.DRAFT,
        title: session?.title ?? `Melhores do Ano ${y}`,
        seasonId: season?.id ?? null,
        published,
      },
      voteCategories: VOTE_CATEGORIES,
      xiSlots: BEST_XI_SLOTS,
      fairPlayCandidates:
        !published && session?.status === VotingStatus.OPEN
          ? await this.rankingsService.fairPlayCandidates(y)
          : [],
      awards: published ? sortAwards(awards) : [],
    };
  }

  async history() {
    const [awards, sessions] = await Promise.all([
      this.awardsRepo.find({ relations: { user: true, season: true } }),
      this.sessionsRepo.find({ order: { createdAt: 'ASC' } }),
    ]);
    const latest = new Map(sessions.map((s) => [s.seasonId, s]));
    const byYear = new Map<number, SeasonAward[]>();
    for (const award of awards) {
      const list = byYear.get(award.season.year) ?? [];
      list.push(award);
      byYear.set(award.season.year, list);
    }
    return [...byYear.entries()]
      .filter(([, list]) =>
        isPublished(latest.get(list[0].seasonId) ?? null, list.length),
      )
      .sort(([a], [b]) => b - a)
      .map(([year, list]) => ({ year, awards: sortAwards(list) }));
  }

  openVoting(year: number): Promise<VotingSession> {
    return this.mutate(year, (manager, season, session) => {
      if (session?.status === VotingStatus.OPEN) {
        throw new BadRequestException('A votação já está aberta');
      }
      const next =
        session ??
        manager.create(VotingSession, {
          seasonId: season.id,
          title: `Melhores do Ano ${year}`,
        });
      next.status = VotingStatus.OPEN;
      return manager.save(next);
    });
  }

  closeVoting(year: number): Promise<VotingSession> {
    return this.mutate(year, async (manager, season, session) => {
      if (session?.status !== VotingStatus.OPEN) {
        throw new BadRequestException('A votação não está aberta');
      }
      // Prêmios antigos de uma votação reaberta antes do congelamento.
      await manager.delete(SeasonAward, { seasonId: season.id });
      session.status = VotingStatus.CLOSED;
      return manager.save(session);
    });
  }

  async castVote(year: number, voterId: string, dto: CastVoteDto) {
    if (!VOTE_CATEGORIES.includes(dto.category)) {
      throw new BadRequestException('Categoria não é de votação');
    }
    const isXi = dto.category === AwardCategory.BEST_XI;
    const slot = isXi ? (dto.slot ?? '').trim() : '';
    if (isXi && !isBestXiSlot(slot)) {
      throw new BadRequestException('Posição inválida para o melhor onze');
    }

    const session = await this.findSessionByYear(year);
    if (session?.status !== VotingStatus.OPEN) {
      throw new BadRequestException('Votação não está aberta');
    }

    const voter = await this.usersService.findById(voterId);
    if (
      voter.role !== UserRole.ASSOCIADO &&
      voter.role !== UserRole.DIRETORIA &&
      voter.role !== UserRole.GOLEIRO
    ) {
      throw new BadRequestException('Perfil não pode votar');
    }

    await this.usersService.findById(dto.nomineeUserId);

    if (!isXi) {
      const candidates = await this.rankingsService.fairPlayCandidates(year);
      if (!candidates.some((c) => c.userId === dto.nomineeUserId)) {
        throw new BadRequestException(
          'Este jogador não concorre ao troféu Fair Play',
        );
      }
    }

    const xiVotes = await this.votesRepo.find({
      where: {
        sessionId: session.id,
        voterId,
        category: dto.category,
      },
    });
    if (
      xiVotes.some(
        (v) => v.slot !== slot && v.nomineeUserId === dto.nomineeUserId,
      )
    ) {
      throw new BadRequestException(
        'Este jogador já foi escolhido em outra posição do onze',
      );
    }

    const vote =
      xiVotes.find((v) => v.slot === slot) ??
      this.votesRepo.create({
        sessionId: session.id,
        voterId,
        category: dto.category,
        slot,
      });
    vote.nomineeUserId = dto.nomineeUserId;
    await this.votesRepo.save(vote);
    return { ok: true };
  }

  async myVotes(year: number, voterId: string) {
    const session = await this.findSessionByYear(year);
    if (!session) return [];
    const votes = await this.votesRepo.find({
      where: {
        sessionId: session.id,
        voterId,
        category: In(VOTE_CATEGORIES),
      },
      relations: { nominee: true },
    });
    return votes.map((v) => ({
      category: v.category,
      slot: v.slot || null,
      nomineeUserId: v.nomineeUserId,
      nomineeName: v.nominee?.name ?? '',
    }));
  }

  async publish(year: number) {
    const [rankings, fairPlay] = await Promise.all([
      this.rankingsService.overview(year),
      this.rankingsService.fairPlayCandidates(year),
    ]);
    await this.mutate(year, async (manager, season, session) => {
      if (!session || session.status === VotingStatus.DRAFT) {
        throw new BadRequestException(
          'Abra a votação antes de publicar os prêmios',
        );
      }
      const votes = await manager.find(AwardVote, {
        where: { sessionId: session.id, category: In(VOTE_CATEGORIES) },
        order: { createdAt: 'ASC' },
      });
      const drafts = [
        ...statsWinners(AwardCategory.BEST_PLAYER, rankings.motm),
        ...statsWinners(AwardCategory.BEST_CAPTAIN, rankings.captains),
        ...statsWinners(AwardCategory.TOP_SCORER, rankings.goals),
        ...statsWinners(AwardCategory.TOP_ASSIST, rankings.assists),
        ...fairPlayWinners(votes, new Set(fairPlay.map((c) => c.userId))),
        ...bestXiWinners(votes),
      ];
      if (!drafts.length) {
        throw new BadRequestException(
          'Ainda não há votos nem estatísticas para publicar',
        );
      }
      await manager.delete(SeasonAward, { seasonId: season.id });
      await manager.insert(
        SeasonAward,
        drafts.map((d) => ({ ...d, seasonId: season.id })),
      );
      session.status = VotingStatus.CLOSED;
      session.publishedAt = new Date();
      await manager.save(session);
    });
    return this.getSession(year);
  }
}
