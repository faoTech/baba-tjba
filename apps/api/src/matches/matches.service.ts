import { assertBaviTeam } from './bavi-rules';
import {
  DEFAULT_BANNER_MESSAGE,
  DEFAULT_TACTIC,
  MatchStatus,
  MatchType,
  TeamColor,
  UserRole,
} from '@baba-tjba/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import { CreateMatchDto } from './dto/create-match.dto';
import { UpdateMatchDto } from './dto/update-match.dto';
import { Attendance } from './entities/attendance.entity';
import { MatchGoalkeeper } from './entities/match-goalkeeper.entity';
import { Match } from './entities/match.entity';
import { assertMatchWritable, type MatchWriteScope } from './match-write';
import { SeasonsService } from './seasons.service';

export type PublicMatch = {
  id: string;
  seasonId: string;
  type: MatchType;
  status: MatchStatus;
  startsAt: Date;
  durationMinutes: number;
  playersPerSide: number;
  tactic: string;
  location: string;
  title: string | null;
  refereeName: string | null;
  goalkeepers: Array<{ id: string; name: string }>;
  createdById: string;
  blueCaptainId: string | null;
  yellowCaptainId: string | null;
  blueCaptainName?: string | null;
  yellowCaptainName?: string | null;
  blueTeamColor: TeamColor;
  yellowTeamColor: TeamColor;
  notes: string | null;
  bannerMessage: string;
  firstPickTeam: TeamColor | null;
  coinTossDone: boolean;
  attendanceCount?: number;
};

@Injectable()
export class MatchesService {
  constructor(
    @InjectRepository(Match)
    private readonly matchesRepo: Repository<Match>,
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    @InjectRepository(MatchGoalkeeper)
    private readonly goalkeepersRepo: Repository<MatchGoalkeeper>,
    private readonly seasonsService: SeasonsService,
    private readonly usersService: UsersService,
    private readonly notificationsService: NotificationsService,
  ) {}

  assertWritable(match: Match, scope: MatchWriteScope): void {
    assertMatchWritable(match, scope);
  }

  toPublic(match: Match, attendanceCount?: number): PublicMatch {
    return {
      id: match.id,
      seasonId: match.seasonId,
      type: match.type,
      status: match.status,
      startsAt: match.startsAt,
      durationMinutes: match.durationMinutes,
      playersPerSide: match.playersPerSide,
      tactic: match.tactic,
      location: match.location,
      title: match.title,
      refereeName: match.refereeName,
      goalkeepers: (match.goalkeepers ?? [])
        .map((row) => ({
          id: row.userId,
          name: row.user?.name ?? 'Goleiro',
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
      createdById: match.createdById,
      blueCaptainId: match.blueCaptainId,
      yellowCaptainId: match.yellowCaptainId,
      blueCaptainName: match.blueCaptain?.name ?? null,
      yellowCaptainName: match.yellowCaptain?.name ?? null,
      blueTeamColor: match.blueTeamColor,
      yellowTeamColor: match.yellowTeamColor,
      notes: match.notes,
      bannerMessage: match.bannerMessage || DEFAULT_BANNER_MESSAGE,
      firstPickTeam: match.firstPickTeam,
      coinTossDone: Boolean(match.firstPickTeam && match.coinTossAt),
      attendanceCount,
    };
  }

  async findById(id: string): Promise<Match> {
    const match = await this.matchesRepo.findOne({
      where: { id },
      relations: {
        blueCaptain: true,
        yellowCaptain: true,
        createdBy: true,
        goalkeepers: { user: true },
      },
    });
    if (!match) throw new NotFoundException('Partida não encontrada');
    return match;
  }

  async list(): Promise<PublicMatch[]> {
    const matches = await this.matchesRepo.find({
      relations: {
        blueCaptain: true,
        yellowCaptain: true,
        goalkeepers: { user: true },
      },
      order: { startsAt: 'DESC' },
    });
    return matches.map((m) => this.toPublic(m));
  }

  async getPublic(id: string): Promise<PublicMatch> {
    const match = await this.findById(id);
    return this.toPublic(match);
  }

  async create(dto: CreateMatchDto, createdById: string): Promise<PublicMatch> {
    const startsAt = new Date(dto.startsAt);
    if (Number.isNaN(startsAt.getTime())) {
      throw new BadRequestException('Data/hora inválida');
    }

    const year = dto.seasonYear ?? startsAt.getFullYear();
    const season = await this.seasonsService.ensureYear(year);

    if (dto.blueCaptainId) await this.usersService.findById(dto.blueCaptainId);
    if (dto.yellowCaptainId) {
      await this.usersService.findById(dto.yellowCaptainId);
    }
    if (
      dto.blueCaptainId &&
      dto.yellowCaptainId &&
      dto.blueCaptainId === dto.yellowCaptainId
    ) {
      throw new BadRequestException(
        'O mesmo jogador não pode ser capitão dos dois times',
      );
    }

    const match = this.matchesRepo.create({
      seasonId: season.id,
      type: dto.type ?? MatchType.REGULAR,
      status: MatchStatus.DRAFT,
      startsAt,
      durationMinutes: dto.durationMinutes ?? 90,
      playersPerSide: 10,
      tactic: DEFAULT_TACTIC,
      location: dto.location ?? 'Praia de Piatã',
      title: dto.title ?? null,
      refereeName: dto.refereeName?.trim() || null,
      createdById,
      blueCaptainId: dto.blueCaptainId ?? null,
      yellowCaptainId: dto.yellowCaptainId ?? null,
      blueTeamColor:
        dto.blueTeamColor ??
        ((dto.type ?? MatchType.REGULAR) === MatchType.BAVI
          ? TeamColor.BAHIA
          : TeamColor.BLUE),
      yellowTeamColor:
        dto.yellowTeamColor ??
        ((dto.type ?? MatchType.REGULAR) === MatchType.BAVI
          ? TeamColor.VITORIA
          : TeamColor.YELLOW),
      notes: dto.notes ?? null,
      bannerMessage: dto.bannerMessage?.trim() || DEFAULT_BANNER_MESSAGE,
    });

    await this.assertCaptains(match);
    const saved = await this.matchesRepo.save(match);
    await this.replaceGoalkeepers(saved.id, dto.goalkeeperIds ?? []);
    return this.getPublic(saved.id);
  }

  async update(id: string, dto: UpdateMatchDto): Promise<PublicMatch> {
    const match = await this.findById(id);
    this.assertWritable(match, 'details');

    if (dto.startsAt !== undefined) {
      const startsAt = new Date(dto.startsAt);
      if (Number.isNaN(startsAt.getTime())) {
        throw new BadRequestException('Data/hora inválida');
      }
      match.startsAt = startsAt;
    }
    if (dto.type !== undefined) match.type = dto.type;
    if (dto.durationMinutes !== undefined) {
      match.durationMinutes = dto.durationMinutes;
    }
    if (dto.location !== undefined) match.location = dto.location;
    if (dto.title !== undefined) match.title = dto.title;
    if (dto.refereeName !== undefined) {
      match.refereeName = dto.refereeName?.trim() || null;
    }
    if (dto.notes !== undefined) match.notes = dto.notes;
    if (dto.bannerMessage !== undefined) {
      match.bannerMessage = dto.bannerMessage?.trim() || DEFAULT_BANNER_MESSAGE;
    }
    if (dto.blueTeamColor !== undefined)
      match.blueTeamColor = dto.blueTeamColor;
    if (dto.yellowTeamColor !== undefined) {
      match.yellowTeamColor = dto.yellowTeamColor;
    }
    if (dto.blueCaptainId !== undefined) {
      if (dto.blueCaptainId) {
        await this.usersService.findById(dto.blueCaptainId);
      }
      match.blueCaptainId = dto.blueCaptainId;
      // A relação carregada sobrescreveria a FK no save.
      delete (match as Partial<Match>).blueCaptain;
    }
    if (dto.yellowCaptainId !== undefined) {
      if (dto.yellowCaptainId) {
        await this.usersService.findById(dto.yellowCaptainId);
      }
      match.yellowCaptainId = dto.yellowCaptainId;
      delete (match as Partial<Match>).yellowCaptain;
    }

    if (
      match.blueCaptainId &&
      match.yellowCaptainId &&
      match.blueCaptainId === match.yellowCaptainId
    ) {
      throw new BadRequestException(
        'O mesmo jogador não pode ser capitão dos dois times',
      );
    }

    const sidesChanged =
      dto.type !== undefined ||
      dto.blueTeamColor !== undefined ||
      dto.yellowTeamColor !== undefined;
    await this.assertCaptains(
      match,
      sidesChanged || dto.blueCaptainId !== undefined,
      sidesChanged || dto.yellowCaptainId !== undefined,
    );
    await this.matchesRepo.save(match);
    if (dto.goalkeeperIds !== undefined) {
      await this.replaceGoalkeepers(id, dto.goalkeeperIds);
    }
    return this.getPublic(id);
  }

  async designatedGoalkeeperIds(matchId: string): Promise<string[]> {
    const rows = await this.goalkeepersRepo.find({ where: { matchId } });
    return rows.map((row) => row.userId);
  }

  private async replaceGoalkeepers(matchId: string, userIds: string[]) {
    const unique = [...new Set(userIds)];
    for (const userId of unique) {
      const user = await this.usersService.findById(userId);
      if (user.role !== UserRole.GOLEIRO) {
        throw new BadRequestException(
          'Só goleiros podem ser definidos nesta lista',
        );
      }
      if (!this.usersService.isAccountActive(user)) {
        throw new BadRequestException(this.usersService.accessMessage(user));
      }
    }
    await this.goalkeepersRepo.delete({ matchId });
    if (unique.length === 0) return;
    await this.goalkeepersRepo.save(
      unique.map((userId) => this.goalkeepersRepo.create({ matchId, userId })),
    );
  }

  private async assertCaptains(match: Match, blue = true, yellow = true) {
    const manager = this.matchesRepo.manager;
    if (blue && match.blueCaptainId) {
      const captain = await this.usersService.findById(match.blueCaptainId);
      if (captain.role === UserRole.GOLEIRO) {
        throw new BadRequestException('Goleiro não pode ser capitão');
      }
      await assertBaviTeam(
        manager,
        match,
        match.blueTeamColor,
        match.blueCaptainId,
        'capitão',
      );
    }
    if (yellow && match.yellowCaptainId) {
      const captain = await this.usersService.findById(match.yellowCaptainId);
      if (captain.role === UserRole.GOLEIRO) {
        throw new BadRequestException('Goleiro não pode ser capitão');
      }
      await assertBaviTeam(
        manager,
        match,
        match.yellowTeamColor,
        match.yellowCaptainId,
        'capitão',
      );
    }
  }

  async setStatus(id: string, status: MatchStatus): Promise<PublicMatch> {
    const match = await this.findById(id);
    this.assertWritable(match, 'lifecycle');
    match.status = status;
    await this.matchesRepo.save(match);
    return this.getPublic(id);
  }

  async finalizeMatch(id: string): Promise<Match> {
    const match = await this.findById(id);
    if (
      match.status === MatchStatus.FINALIZED ||
      match.status === MatchStatus.FINISHED
    ) {
      return match;
    }
    if (
      match.status !== MatchStatus.LIVE &&
      match.status !== MatchStatus.PICKING
    ) {
      throw new BadRequestException(
        'A partida só pode ser finalizada durante o jogo',
      );
    }

    await this.matchesRepo.manager.transaction(async (manager) => {
      const locked = await manager.findOne(Match, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!locked) throw new NotFoundException('Partida não encontrada');
      if (
        locked.status === MatchStatus.FINALIZED ||
        locked.status === MatchStatus.FINISHED
      ) {
        return;
      }
      if (
        locked.status !== MatchStatus.LIVE &&
        locked.status !== MatchStatus.PICKING
      ) {
        throw new BadRequestException(
          'A partida só pode ser finalizada durante o jogo',
        );
      }

      locked.status = MatchStatus.FINALIZED;
      locked.finalizedAt = locked.finalizedAt ?? new Date();
      await manager.save(locked);

      if (!locked.motmNotifiedAt) {
        const attendance = await manager.find(Attendance, {
          where: { matchId: id },
        });
        const userIds = attendance
          .map((row) => row.userId)
          .filter((userId): userId is string => Boolean(userId));
        await this.notificationsService.notifyUsersOnce(userIds, {
          title: 'Votação de melhor em campo aberta',
          body: 'A partida foi finalizada. Vote no melhor em campo.',
          linkPath: `/partidas/${id}/jogo`,
          kind: 'MOTM_OPEN',
          dedupeKey: `motm-open:${id}`,
        });
        locked.motmNotifiedAt = new Date();
        await manager.save(locked);
      }
    });

    return this.findById(id);
  }

  async closeMatch(id: string): Promise<PublicMatch> {
    const match = await this.findById(id);
    if (match.status === MatchStatus.FINISHED) {
      return this.getPublic(id);
    }
    if (match.status !== MatchStatus.FINALIZED) {
      throw new BadRequestException(
        'Só é possível encerrar uma partida finalizada',
      );
    }
    match.status = MatchStatus.FINISHED;
    match.finishedAt = match.finishedAt ?? new Date();
    await this.matchesRepo.save(match);
    return this.getPublic(id);
  }

  async reopenMatch(id: string): Promise<PublicMatch> {
    const match = await this.findById(id);
    if (match.status !== MatchStatus.FINISHED) {
      throw new BadRequestException(
        'Só é possível reabrir uma partida encerrada',
      );
    }
    match.status = MatchStatus.FINALIZED;
    await this.matchesRepo.save(match);
    return this.getPublic(id);
  }
}
