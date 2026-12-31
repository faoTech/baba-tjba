import {
  GuestFeeStatus,
  MatchStatus,
  MatchType,
  PlayerPosition,
  UserRole,
} from '@baba-tjba/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FinanceService } from '../finance/finance.service';
import { PlayerProfilesService } from '../users/player-profiles.service';
import { UsersService } from '../users/users.service';
import { heartTeamsByUserIds } from './bavi-rules';
import { AddGuestAttendanceDto } from './dto/add-guest-attendance.dto';
import { Attendance } from './entities/attendance.entity';
import { Guest } from './entities/guest.entity';
import { MatchesService } from './matches.service';

export type PublicAttendance = {
  id: string;
  matchId: string;
  arrivalOrder: number | null;
  arrivedAt: Date;
  eligible: boolean;
  eligibilityReason: string | null;
  kind: 'MEMBER' | 'GUEST';
  userId: string | null;
  userName: string | null;
  userRole: UserRole | null;
  positions?: PlayerPosition[];
  heartTeam?: string | null;
  guestId: string | null;
  guestName: string | null;
  broughtByUserId: string | null;
  broughtByName: string | null;
  guestFeeStatus: GuestFeeStatus | null;
  guestFeeAmountCents: number | null;
  guestFeePaidAt: Date | null;
};

@Injectable()
export class AttendanceService {
  constructor(
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    @InjectRepository(Guest)
    private readonly guestsRepo: Repository<Guest>,
    private readonly matchesService: MatchesService,
    private readonly usersService: UsersService,
    private readonly financeService: FinanceService,
    private readonly profilesService: PlayerProfilesService,
  ) {}

  private toPublic(
    row: Attendance,
    guestFee?: {
      status: GuestFeeStatus;
      amountCents: number | null;
      paidAt: Date | null;
    } | null,
  ): PublicAttendance {
    const isGuest = Boolean(row.guestId);
    return {
      id: row.id,
      matchId: row.matchId,
      arrivalOrder: row.arrivalOrder,
      arrivedAt: row.arrivedAt,
      eligible: row.eligible,
      eligibilityReason: row.eligibilityReason,
      kind: isGuest ? 'GUEST' : 'MEMBER',
      userId: row.userId,
      userName: row.user?.name ?? null,
      userRole: row.user?.role ?? null,
      guestId: row.guestId,
      guestName: row.guest?.name ?? null,
      broughtByUserId: row.guest?.broughtByUserId ?? null,
      broughtByName: row.guest?.broughtBy?.name ?? null,
      guestFeeStatus: isGuest
        ? (guestFee?.status ?? GuestFeeStatus.PENDING)
        : null,
      guestFeeAmountCents: isGuest ? (guestFee?.amountCents ?? null) : null,
      guestFeePaidAt: isGuest ? (guestFee?.paidAt ?? null) : null,
    };
  }

  async listByMatch(matchId: string): Promise<PublicAttendance[]> {
    const match = await this.matchesService.findById(matchId);
    await this.financeService.ensureGuestFeesForMatch(matchId);
    const rows = await this.attendanceRepo.find({
      where: { matchId },
      relations: { user: true, guest: { broughtBy: true } },
      order: { arrivalOrder: 'ASC' },
    });
    const fees = await this.financeService.getGuestFeesByAttendanceIds(
      rows.filter((row) => row.guestId).map((row) => row.id),
    );
    const userIds = rows.map((row) => row.userId);
    const [heartTeams, positions] = await Promise.all([
      heartTeamsByUserIds(this.attendanceRepo.manager, userIds),
      this.profilesService.positionsByUserIds(
        userIds.filter((id): id is string => Boolean(id)),
      ),
    ]);
    const at = (row: Attendance) => new Date(row.arrivedAt).getTime();
    const isGk = (row: Attendance) => row.user?.role === UserRole.GOLEIRO;
    const rank = (row: Attendance) => (isGk(row) ? 2 : row.guestId ? 1 : 0);
    const isBavi = match.type === MatchType.BAVI;
    let arrival = 0;
    return rows
      .sort((a, b) => {
        if (isBavi) {
          return (
            rank(a) - rank(b) ||
            (a.guest?.name ?? a.user?.name ?? '').localeCompare(
              b.guest?.name ?? b.user?.name ?? '',
              'pt-BR',
            )
          );
        }
        return (
          rank(a) - rank(b) || at(a) - at(b) || a.arrivalOrder - b.arrivalOrder
        );
      })
      .map((row) => ({
        ...this.toPublic(row, fees.get(row.id) ?? null),
        arrivalOrder: isBavi || isGk(row) ? null : ++arrival,
        heartTeam: row.userId ? (heartTeams.get(row.userId) ?? null) : null,
        positions: row.userId ? (positions.get(row.userId) ?? []) : [],
      }));
  }

  /** Ordered pick queue: eligible field members first by arrival, then guests. */
  async pickQueue(matchId: string): Promise<{
    membersEligible: PublicAttendance[];
    membersIneligible: PublicAttendance[];
    guests: PublicAttendance[];
    goalkeepers: PublicAttendance[];
  }> {
    const all = await this.listByMatch(matchId);
    const field = all.filter((a) => a.userRole !== UserRole.GOLEIRO);
    return {
      membersEligible: field.filter((a) => a.kind === 'MEMBER' && a.eligible),
      membersIneligible: field.filter(
        (a) => a.kind === 'MEMBER' && !a.eligible,
      ),
      guests: field.filter((a) => a.kind === 'GUEST'),
      goalkeepers: all.filter((a) => a.userRole === UserRole.GOLEIRO),
    };
  }

  async ensureDesignatedGoalkeepers(
    matchId: string,
    onlyUserIds?: string[],
  ): Promise<void> {
    const ids =
      onlyUserIds ??
      (await this.matchesService.designatedGoalkeeperIds(matchId));
    for (const userId of ids) {
      const existing = await this.attendanceRepo.findOne({
        where: { matchId, userId },
      });
      if (existing) continue;
      await this.addMember(matchId, userId);
    }
  }

  private async nextOrder(matchId: string): Promise<number> {
    const result = await this.attendanceRepo
      .createQueryBuilder('a')
      .select('MAX(a.arrival_order)', 'max')
      .where('a.match_id = :matchId', { matchId })
      .getRawOne<{ max: string | null }>();
    return Number(result?.max ?? 0) + 1;
  }

  private async assertListOpen(matchId: string): Promise<void> {
    const match = await this.matchesService.findById(matchId);
    if (match.status === MatchStatus.DRAFT) {
      throw new BadRequestException('A lista de presença ainda não foi aberta');
    }
    this.matchesService.assertWritable(match, 'attendance');
  }

  async addMember(matchId: string, userId: string): Promise<PublicAttendance> {
    await this.assertListOpen(matchId);
    const user = await this.usersService.findById(userId);
    if (!this.usersService.isAccountActive(user)) {
      throw new BadRequestException(this.usersService.accessMessage(user));
    }

    const existing = await this.attendanceRepo.findOne({
      where: { matchId, userId },
    });
    if (existing) {
      throw new ConflictException('Jogador já está na lista de presença');
    }

    const eligibility = await this.financeService.getEligibility(userId);
    const order = await this.nextOrder(matchId);

    const row = this.attendanceRepo.create({
      matchId,
      userId: user.id,
      guestId: null,
      arrivalOrder: order,
      arrivedAt: new Date(),
      eligible: eligibility.eligible,
      eligibilityReason: eligibility.reason,
    });
    const saved = await this.attendanceRepo.save(row);
    const full = await this.attendanceRepo.findOne({
      where: { id: saved.id },
      relations: { user: true, guest: { broughtBy: true } },
    });
    return this.toPublic(full!);
  }

  async addGuest(
    matchId: string,
    dto: AddGuestAttendanceDto,
  ): Promise<PublicAttendance> {
    await this.assertListOpen(matchId);
    const broughtBy = await this.usersService.findById(dto.broughtByUserId);
    if (!this.usersService.isAccountActive(broughtBy)) {
      throw new BadRequestException(this.usersService.accessMessage(broughtBy));
    }

    if (
      broughtBy.role !== UserRole.ASSOCIADO &&
      broughtBy.role !== UserRole.DIRETORIA
    ) {
      throw new BadRequestException(
        'Convidado deve ser levado por associado ou diretoria',
      );
    }

    const guest = await this.guestsRepo.save(
      this.guestsRepo.create({
        name: dto.name.trim(),
        broughtByUserId: broughtBy.id,
      }),
    );

    const order = await this.nextOrder(matchId);
    const row = this.attendanceRepo.create({
      matchId,
      userId: null,
      guestId: guest.id,
      arrivalOrder: order,
      arrivedAt: new Date(),
      eligible: true,
      eligibilityReason: 'Convidado (após associados na escolha)',
    });
    const saved = await this.attendanceRepo.save(row);
    const guestFee =
      await this.financeService.ensureGuestFeeForAttendance(saved);
    const full = await this.attendanceRepo.findOne({
      where: { id: saved.id },
      relations: { user: true, guest: { broughtBy: true } },
    });
    return this.toPublic(full!, guestFee);
  }

  async remove(matchId: string, attendanceId: string): Promise<void> {
    await this.assertListOpen(matchId);
    const row = await this.attendanceRepo.findOne({
      where: { id: attendanceId, matchId },
    });
    if (!row) throw new NotFoundException('Presença não encontrada');
    await this.attendanceRepo.remove(row);
  }

  async refreshEligibility(matchId: string): Promise<PublicAttendance[]> {
    await this.assertListOpen(matchId);
    const rows = await this.attendanceRepo.find({
      where: { matchId },
      relations: { user: true, guest: { broughtBy: true } },
    });

    for (const row of rows) {
      if (row.userId) {
        const eligibility = await this.financeService.getEligibility(
          row.userId,
        );
        row.eligible = eligibility.eligible;
        row.eligibilityReason = eligibility.reason;
        await this.attendanceRepo.save(row);
      }
    }

    return this.listByMatch(matchId);
  }
}
