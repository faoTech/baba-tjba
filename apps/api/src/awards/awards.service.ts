import {
  AwardCategory,
  AwardSource,
  BEST_XI_SLOTS,
  UserRole,
  VotingStatus,
  isBestXiSlot,
} from '@baba-tjba/shared';
import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RankingsService } from '../matches/rankings.service';
import { SeasonsService } from '../matches/seasons.service';
import { UsersService } from '../users/users.service';
import { CastVoteDto } from './dto/cast-vote.dto';
import { AwardVote } from './entities/award-vote.entity';
import { SeasonAward } from './entities/season-award.entity';
import { VotingSession } from './entities/voting-session.entity';

const VOTE_CATEGORIES = [
  AwardCategory.BEST_PLAYER,
  AwardCategory.BEST_CAPTAIN,
  AwardCategory.BEST_XI,
] as const;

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

  async getOrCreateSession(year: number): Promise<VotingSession> {
    const season = await this.seasonsService.ensureYear(year);
    let session = await this.sessionsRepo.findOne({
      where: { seasonId: season.id },
      order: { createdAt: 'DESC' },
    });
    if (!session) {
      session = await this.sessionsRepo.save(
        this.sessionsRepo.create({
          seasonId: season.id,
          status: VotingStatus.DRAFT,
          title: `Melhores do Ano ${year}`,
        }),
      );
    }
    return session;
  }

  async getSession(year?: number) {
    const y = year ?? new Date().getFullYear();
    const session = await this.getOrCreateSession(y);
    const awards = await this.awardsRepo.find({
      where: { seasonId: session.seasonId },
      relations: { user: true },
    });
    return {
      year: y,
      session: {
        id: session.id,
        status: session.status,
        title: session.title,
        seasonId: session.seasonId,
      },
      voteCategories: VOTE_CATEGORIES,
      xiSlots: BEST_XI_SLOTS,
      awards: awards.map((a) => ({
        id: a.id,
        category: a.category,
        slot: a.slot || null,
        userId: a.userId,
        userName: a.user?.name ?? '',
        source: a.source,
        votesCount: a.votesCount,
        statsValue: a.statsValue,
      })),
    };
  }

  async openVoting(year: number): Promise<VotingSession> {
    const session = await this.getOrCreateSession(year);
    session.status = VotingStatus.OPEN;
    return this.sessionsRepo.save(session);
  }

  async closeVoting(year: number): Promise<VotingSession> {
    const session = await this.getOrCreateSession(year);
    session.status = VotingStatus.CLOSED;
    return this.sessionsRepo.save(session);
  }

  async castVote(year: number, voterId: string, dto: CastVoteDto) {
    if (
      dto.category !== AwardCategory.BEST_PLAYER &&
      dto.category !== AwardCategory.BEST_CAPTAIN &&
      dto.category !== AwardCategory.BEST_XI
    ) {
      throw new BadRequestException('Categoria não é de votação');
    }

    const slot =
      dto.category === AwardCategory.BEST_XI ? (dto.slot ?? '').trim() : '';
    if (dto.category === AwardCategory.BEST_XI && !isBestXiSlot(slot)) {
      throw new BadRequestException('Posição inválida para o melhor onze');
    }

    const session = await this.getOrCreateSession(year);
    if (session.status !== VotingStatus.OPEN) {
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

    if (dto.category === AwardCategory.BEST_XI) {
      const otherXiVotes = await this.votesRepo.find({
        where: {
          sessionId: session.id,
          voterId,
          category: AwardCategory.BEST_XI,
        },
      });
      const usedElsewhere = otherXiVotes.some(
        (v) => v.slot !== slot && v.nomineeUserId === dto.nomineeUserId,
      );
      if (usedElsewhere) {
        throw new BadRequestException(
          'Este jogador já foi escolhido em outra posição do onze',
        );
      }
    }

    let vote = await this.votesRepo.findOne({
      where: {
        sessionId: session.id,
        voterId,
        category: dto.category,
        slot,
      },
    });

    if (vote) {
      vote.nomineeUserId = dto.nomineeUserId;
    } else {
      vote = this.votesRepo.create({
        sessionId: session.id,
        voterId,
        category: dto.category,
        slot,
        nomineeUserId: dto.nomineeUserId,
      });
    }
    await this.votesRepo.save(vote);
    return { ok: true };
  }

  async myVotes(year: number, voterId: string) {
    const session = await this.getOrCreateSession(year);
    const votes = await this.votesRepo.find({
      where: { sessionId: session.id, voterId },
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
    const session = await this.getOrCreateSession(year);
    if (session.status === VotingStatus.OPEN) {
      session.status = VotingStatus.CLOSED;
      await this.sessionsRepo.save(session);
    }

    await this.awardsRepo.delete({ seasonId: session.seasonId });

    await this.publishVoteWinner(
      session,
      AwardCategory.BEST_PLAYER,
      '',
    );
    await this.publishVoteWinner(
      session,
      AwardCategory.BEST_CAPTAIN,
      '',
    );
    await this.publishBestXi(session);

    const rankings = await this.rankingsService.overview(year);
    const topScorer = rankings.goals.find((g) => !g.isGuest && g.userId);
    if (topScorer?.userId) {
      await this.awardsRepo.save(
        this.awardsRepo.create({
          seasonId: session.seasonId,
          category: AwardCategory.TOP_SCORER,
          slot: '',
          userId: topScorer.userId,
          source: AwardSource.STATS,
          votesCount: 0,
          statsValue: topScorer.value,
        }),
      );
    }
    const topAssist = rankings.assists.find((g) => !g.isGuest && g.userId);
    if (topAssist?.userId) {
      await this.awardsRepo.save(
        this.awardsRepo.create({
          seasonId: session.seasonId,
          category: AwardCategory.TOP_ASSIST,
          slot: '',
          userId: topAssist.userId,
          source: AwardSource.STATS,
          votesCount: 0,
          statsValue: topAssist.value,
        }),
      );
    }

    return this.getSession(year);
  }

  private async publishVoteWinner(
    session: VotingSession,
    category: AwardCategory,
    slot: string,
    excludedUserIds: Set<string> = new Set(),
  ): Promise<string | null> {
    const votes = await this.votesRepo.find({
      where: { sessionId: session.id, category, slot },
    });
    const tally = new Map<string, number>();
    for (const v of votes) {
      if (excludedUserIds.has(v.nomineeUserId)) continue;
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
    if (!winnerId) return null;

    await this.awardsRepo.save(
      this.awardsRepo.create({
        seasonId: session.seasonId,
        category,
        slot,
        userId: winnerId,
        source: AwardSource.VOTE,
        votesCount: max,
        statsValue: null,
      }),
    );
    return winnerId;
  }

  private async publishBestXi(session: VotingSession): Promise<void> {
    const used = new Set<string>();
    for (const slot of BEST_XI_SLOTS) {
      const winnerId = await this.publishVoteWinner(
        session,
        AwardCategory.BEST_XI,
        slot,
        used,
      );
      if (winnerId) used.add(winnerId);
    }
  }
}
