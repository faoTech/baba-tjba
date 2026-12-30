import {
  AccountStatus,
  FeeStatus,
  GuestFeeStatus,
  MatchStatus,
  UserRole,
} from '@baba-tjba/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Attendance } from '../matches/entities/attendance.entity';
import { Match } from '../matches/entities/match.entity';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { UpdateFinanceSettingsDto } from './dto/update-finance-settings.dto';
import { UpdateGuestFeeDto } from './dto/update-guest-fee.dto';
import { UpsertFeeDto } from './dto/upsert-fee.dto';
import { FinanceSettings } from './entities/finance-settings.entity';
import { GuestFee } from './entities/guest-fee.entity';
import { MembershipFee } from './entities/membership-fee.entity';

export type PublicFee = {
  id: string;
  userId: string;
  userName?: string;
  year: number;
  month: number;
  status: FeeStatus;
  amountCents: number | null;
  paidAt: Date | null;
  notes: string | null;
  billingPaused?: boolean;
};

export type EligibilityResult = {
  userId: string;
  eligible: boolean;
  reason: string;
  year: number;
  month: number;
  status: FeeStatus | null;
  exempt: boolean;
};

export type PublicFinanceSettings = {
  memberFeeCents: number;
  guestFeeCents: number;
  updatedAt: Date | null;
};

export type PublicGuestFee = {
  id: string;
  attendanceId: string;
  matchId: string;
  matchTitle: string | null;
  matchStartsAt: Date;
  guestId: string;
  guestName: string;
  broughtByName: string | null;
  status: GuestFeeStatus;
  amountCents: number | null;
  paidAt: Date | null;
  notes: string | null;
};

export type FinanceMemberRow = {
  userId: string;
  name: string;
  role: UserRole;
  phone: string;
  feeId: string | null;
  year: number;
  month: number;
  status: FeeStatus;
  amountCents: number | null;
  paidAt: Date | null;
  notes: string | null;
  eligible: boolean;
  eligibilityReason: string;
  accountStatus: AccountStatus;
  accountStatusReason: string | null;
  accountStatusChangedAt: Date | null;
  outsideBilling: boolean;
};

export type FinanceSummary = {
  year: number;
  month: number;
  membersTotal: number;
  membersPaid: number;
  membersPending: number;
  membersOverdue: number;
  membersReceivedCents: number;
  membersPaidWithoutAmount: number;
  guestsTotal: number;
  guestsPaid: number;
  guestsPending: number;
  guestsExempt: number;
  guestsReceivedCents: number;
  totalReceivedCents: number;
  outsideBillingCount: number;
};

export type FinanceMemberDetail = {
  userId: string;
  name: string;
  role: UserRole;
  phone: string;
  active: boolean;
  accountStatus: AccountStatus;
  accountStatusReason: string | null;
  accountStatusChangedAt: Date | null;
  eligibility: EligibilityResult;
  year: number;
  months: PublicFee[];
};

const FEE_ROLES = new Set<UserRole>([
  UserRole.ASSOCIADO,
  UserRole.SOCIO_TORCEDOR,
]);

const BAHIA_TZ = 'America/Bahia';

@Injectable()
export class FinanceService {
  constructor(
    @InjectRepository(MembershipFee)
    private readonly feesRepo: Repository<MembershipFee>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(FinanceSettings)
    private readonly settingsRepo: Repository<FinanceSettings>,
    @InjectRepository(GuestFee)
    private readonly guestFeesRepo: Repository<GuestFee>,
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    @InjectRepository(Match)
    private readonly matchesRepo: Repository<Match>,
    private readonly usersService: UsersService,
  ) {}

  private toPublic(fee: MembershipFee, userName?: string): PublicFee {
    return {
      id: fee.id,
      userId: fee.userId,
      userName,
      year: fee.year,
      month: fee.month,
      status: fee.status,
      amountCents: fee.amountCents,
      paidAt: fee.paidAt,
      notes: fee.notes,
      billingPaused: false,
    };
  }

  private toPublicGuestFee(fee: GuestFee): PublicGuestFee {
    return {
      id: fee.id,
      attendanceId: fee.attendanceId,
      matchId: fee.matchId,
      matchTitle: fee.match?.title ?? null,
      matchStartsAt: fee.match?.startsAt ?? fee.createdAt,
      guestId: fee.guestId,
      guestName: fee.guest?.name ?? 'Convidado',
      broughtByName: fee.guest?.broughtBy?.name ?? null,
      status: fee.status,
      amountCents: fee.amountCents,
      paidAt: fee.paidAt,
      notes: fee.notes,
    };
  }

  currentCompetence(date = new Date()): { year: number; month: number } {
    return { year: date.getFullYear(), month: date.getMonth() + 1 };
  }

  competenceFromDate(date: Date): { year: number; month: number } {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: BAHIA_TZ,
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(date);
    const get = (type: string) =>
      Number(parts.find((part) => part.type === type)?.value ?? '0');
    return { year: get('year'), month: get('month') };
  }

  isFeeExempt(role: UserRole): boolean {
    return role === UserRole.GOLEIRO || role === UserRole.DIRETORIA;
  }

  private parsePaidAt(value?: string): Date {
    if (!value) return new Date();
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Data de pagamento inválida');
    }
    return parsed;
  }

  async getSettings(): Promise<PublicFinanceSettings> {
    const settings = await this.ensureSettings();
    return {
      memberFeeCents: settings.memberFeeCents,
      guestFeeCents: settings.guestFeeCents,
      updatedAt: settings.updatedAt ?? null,
    };
  }

  async updateSettings(
    dto: UpdateFinanceSettingsDto,
  ): Promise<PublicFinanceSettings> {
    const settings = await this.ensureSettings();
    settings.memberFeeCents = dto.memberFeeCents;
    settings.guestFeeCents = dto.guestFeeCents;
    const saved = await this.settingsRepo.save(settings);
    return {
      memberFeeCents: saved.memberFeeCents,
      guestFeeCents: saved.guestFeeCents,
      updatedAt: saved.updatedAt ?? null,
    };
  }

  async ensureSettings(): Promise<FinanceSettings> {
    const existing = await this.settingsRepo.find({ take: 1 });
    if (existing[0]) return existing[0];
    return this.settingsRepo.save(
      this.settingsRepo.create({
        memberFeeCents: 0,
        guestFeeCents: 0,
      }),
    );
  }

  private resolveMemberAmount(
    status: FeeStatus,
    requested: number | undefined,
    current: number | null | undefined,
    defaultCents: number,
  ): number | null {
    if (requested != null) return requested;
    if (current != null) return current;
    if (status === FeeStatus.PAID && defaultCents > 0) return defaultCents;
    if (defaultCents > 0) return defaultCents;
    return null;
  }

  async upsert(dto: UpsertFeeDto): Promise<PublicFee> {
    const user = await this.usersService.findById(dto.userId);
    if (!FEE_ROLES.has(user.role)) {
      throw new BadRequestException(
        'Somente associados e sócios-torcedores pagam mensalidade',
      );
    }

    const settings = await this.ensureSettings();
    let fee = await this.feesRepo.findOne({
      where: {
        userId: dto.userId,
        year: dto.year,
        month: dto.month,
      },
    });

    const billing = (
      await this.usersService.accountStatesAt([user.id], dto.year, dto.month)
    ).get(user.id);
    if (billing?.outsideBilling) {
      if (
        !fee ||
        fee.status !== FeeStatus.PAID ||
        dto.status !== FeeStatus.PAID
      ) {
        throw new BadRequestException('Este mês está fora da cobrança');
      }
    }

    const amountCents = this.resolveMemberAmount(
      dto.status,
      dto.amountCents,
      fee?.amountCents,
      settings.memberFeeCents,
    );

    if (dto.status === FeeStatus.PAID && amountCents == null) {
      throw new BadRequestException(
        'Informe o valor da mensalidade ou configure o valor padrão',
      );
    }

    if (!fee) {
      fee = this.feesRepo.create({
        userId: dto.userId,
        year: dto.year,
        month: dto.month,
        status: dto.status,
        amountCents,
        notes: dto.notes ?? null,
        paidAt: dto.status === FeeStatus.PAID ? this.parsePaidAt(dto.paidAt) : null,
      });
    } else {
      fee.status = dto.status;
      fee.amountCents = amountCents;
      fee.notes = dto.notes ?? fee.notes;
      fee.paidAt =
        dto.status === FeeStatus.PAID
          ? this.parsePaidAt(dto.paidAt ?? fee.paidAt?.toISOString())
          : null;
    }

    const saved = await this.feesRepo.save(fee);
    return this.toPublic(saved, user.name);
  }

  async listByCompetence(year: number, month: number): Promise<PublicFee[]> {
    const fees = await this.feesRepo.find({
      where: { year, month },
      relations: { user: true },
      order: { status: 'ASC' },
    });
    return fees.map((f) => this.toPublic(f, f.user?.name));
  }

  async listMine(userId: string): Promise<PublicFee[]> {
    const fees = await this.feesRepo.find({
      where: { userId },
      order: { year: 'DESC', month: 'DESC' },
    });
    return fees.map((f) => this.toPublic(f));
  }

  async listOverdue(year?: number, month?: number): Promise<PublicFee[]> {
    const competence = this.currentCompetence();
    const y = year ?? competence.year;
    const m = month ?? competence.month;
    const members = await this.listMembers({ year: y, month: m });
    return members
      .filter((row) => row.status !== FeeStatus.PAID)
      .map((row) => ({
        id: row.feeId ?? `missing-${row.userId}-${y}-${m}`,
        userId: row.userId,
        userName: row.name,
        year: y,
        month: m,
        status: row.status,
        amountCents: row.amountCents,
        paidAt: row.paidAt,
        notes: row.notes ?? (row.feeId ? null : 'Competência sem registro'),
      }));
  }

  async listMembers(params: {
    year: number;
    month: number;
    q?: string;
    status?: FeeStatus;
  }): Promise<FinanceMemberRow[]> {
    return this.listMemberRows(params, false);
  }

  async listOutsideBilling(params: {
    year: number;
    month: number;
    q?: string;
  }): Promise<FinanceMemberRow[]> {
    return this.listMemberRows(params, true);
  }

  private async listMemberRows(
    params: {
      year: number;
      month: number;
      q?: string;
      status?: FeeStatus;
    },
    outsideBilling: boolean,
  ): Promise<FinanceMemberRow[]> {
    const settings = await this.ensureSettings();
    const users = await this.usersRepo.find({
      where: [{ role: UserRole.ASSOCIADO }, { role: UserRole.SOCIO_TORCEDOR }],
      order: { name: 'ASC' },
    });
    const states = await this.usersService.accountStatesAt(
      users.map((user) => user.id),
      params.year,
      params.month,
    );
    const fees = await this.feesRepo.find({
      where: { year: params.year, month: params.month },
    });
    const feeByUser = new Map(fees.map((fee) => [fee.userId, fee]));
    const query = params.q?.trim().toLowerCase();

    const rows: FinanceMemberRow[] = [];
    for (const user of users) {
      const state = states.get(user.id);
      const paused = Boolean(state?.outsideBilling);
      if (paused !== outsideBilling) continue;
      if (query && !user.name.toLowerCase().includes(query)) continue;
      const fee = feeByUser.get(user.id);
      const status = fee?.status ?? FeeStatus.PENDING;
      if (!outsideBilling && params.status && status !== params.status) {
        continue;
      }
      const eligibility = this.eligibilityFromFee(
        user,
        fee,
        params.year,
        params.month,
      );
      rows.push({
        userId: user.id,
        name: user.name,
        role: user.role,
        phone: user.phone,
        feeId: fee?.id ?? null,
        year: params.year,
        month: params.month,
        status,
        amountCents: fee
          ? fee.amountCents
          : settings.memberFeeCents > 0
            ? settings.memberFeeCents
            : null,
        paidAt: fee?.paidAt ?? null,
        notes:
          fee?.notes ??
          (paused
            ? 'Fora da cobrança'
            : fee
              ? null
              : 'Competência sem registro'),
        eligible: eligibility.eligible,
        eligibilityReason: eligibility.reason,
        accountStatus: state?.accountStatus ?? AccountStatus.ACTIVE,
        accountStatusReason: state?.accountStatusReason ?? null,
        accountStatusChangedAt: state?.accountStatusChangedAt ?? null,
        outsideBilling: paused,
      });
    }
    return rows;
  }

  async getMemberDetail(
    userId: string,
    year?: number,
  ): Promise<FinanceMemberDetail> {
    const user = await this.usersService.findById(userId);
    if (!FEE_ROLES.has(user.role)) {
      throw new BadRequestException(
        'Este perfil não entra no acompanhamento de mensalidade',
      );
    }
    const competence = this.currentCompetence();
    const y = year ?? competence.year;
    const settings = await this.ensureSettings();
    const fees = await this.feesRepo.find({
      where: { userId, year: y },
    });
    const byMonth = new Map(fees.map((fee) => [fee.month, fee]));
    const months: PublicFee[] = [];
    for (let month = 1; month <= 12; month += 1) {
      const fee = byMonth.get(month);
      const state = (
        await this.usersService.accountStatesAt([user.id], y, month)
      ).get(user.id);
      const paused = Boolean(state?.outsideBilling);
      if (fee) {
        months.push({
          ...this.toPublic(fee, user.name),
          billingPaused: paused,
        });
      } else {
        months.push({
          id: `missing-${user.id}-${y}-${month}`,
          userId: user.id,
          userName: user.name,
          year: y,
          month,
          status: FeeStatus.PENDING,
          amountCents:
            paused || settings.memberFeeCents <= 0
              ? null
              : settings.memberFeeCents,
          paidAt: null,
          notes: paused ? 'Fora da cobrança' : 'Competência sem registro',
          billingPaused: paused,
        });
      }
    }

    return {
      userId: user.id,
      name: user.name,
      role: user.role,
      phone: user.phone,
      active: user.active,
      accountStatus: user.accountStatus ?? AccountStatus.ACTIVE,
      accountStatusReason: user.accountStatusReason ?? null,
      accountStatusChangedAt: user.accountStatusChangedAt ?? null,
      eligibility: await this.getEligibility(user.id),
      year: y,
      months,
    };
  }

  async getSummary(year: number, month: number): Promise<FinanceSummary> {
    const members = await this.listMembers({ year, month });
    const outside = await this.listOutsideBilling({ year, month });
    const guests = await this.listGuestFees(year, month);

    const membersPaid = members.filter((row) => row.status === FeeStatus.PAID);
    const outsidePaid = outside.filter((row) => row.status === FeeStatus.PAID);
    const membersReceivedCents = [...membersPaid, ...outsidePaid].reduce(
      (sum, row) => sum + (row.amountCents ?? 0),
      0,
    );
    const guestsPaid = guests.filter((row) => row.status === GuestFeeStatus.PAID);
    const guestsReceivedCents = guestsPaid.reduce(
      (sum, row) => sum + (row.amountCents ?? 0),
      0,
    );

    return {
      year,
      month,
      membersTotal: members.length,
      membersPaid: membersPaid.length,
      membersPending: members.filter((row) => row.status === FeeStatus.PENDING)
        .length,
      membersOverdue: members.filter((row) => row.status === FeeStatus.OVERDUE)
        .length,
      membersReceivedCents,
      membersPaidWithoutAmount: membersPaid.filter((row) => row.amountCents == null)
        .length,
      guestsTotal: guests.length,
      guestsPaid: guestsPaid.length,
      guestsPending: guests.filter((row) => row.status === GuestFeeStatus.PENDING)
        .length,
      guestsExempt: guests.filter((row) => row.status === GuestFeeStatus.EXEMPT)
        .length,
      guestsReceivedCents,
      totalReceivedCents: membersReceivedCents + guestsReceivedCents,
      outsideBillingCount: outside.length,
    };
  }

  async ensureGuestFeeForAttendance(
    attendance: Attendance,
  ): Promise<GuestFee> {
    if (!attendance.guestId) {
      throw new BadRequestException('Taxa de convidado exige presença de convidado');
    }
    const existing = await this.guestFeesRepo.findOne({
      where: { attendanceId: attendance.id },
    });
    if (existing) return existing;

    const settings = await this.ensureSettings();
    return this.guestFeesRepo.save(
      this.guestFeesRepo.create({
        attendanceId: attendance.id,
        matchId: attendance.matchId,
        guestId: attendance.guestId,
        status: GuestFeeStatus.PENDING,
        amountCents:
          settings.guestFeeCents > 0 ? settings.guestFeeCents : null,
        paidAt: null,
        notes: null,
      }),
    );
  }

  async ensureGuestFeesForMatch(matchId: string): Promise<void> {
    const rows = await this.attendanceRepo.find({
      where: { matchId },
    });
    const guests = rows.filter((row) => row.guestId);
    if (guests.length === 0) return;
    const existing = await this.guestFeesRepo.find({
      where: { attendanceId: In(guests.map((row) => row.id)) },
    });
    const existingIds = new Set(existing.map((fee) => fee.attendanceId));
    for (const row of guests) {
      if (!existingIds.has(row.id)) {
        await this.ensureGuestFeeForAttendance(row);
      }
    }
  }

  async getGuestFeesByAttendanceIds(
    attendanceIds: string[],
  ): Promise<Map<string, GuestFee>> {
    if (attendanceIds.length === 0) return new Map();
    const fees = await this.guestFeesRepo.find({
      where: { attendanceId: In(attendanceIds) },
    });
    return new Map(fees.map((fee) => [fee.attendanceId, fee]));
  }

  async updateGuestFee(
    matchId: string,
    attendanceId: string,
    dto: UpdateGuestFeeDto,
  ): Promise<PublicGuestFee> {
    const match = await this.matchesRepo.findOne({ where: { id: matchId } });
    if (!match) throw new NotFoundException('Partida não encontrada');
    if (match.status === MatchStatus.CANCELLED) {
      throw new BadRequestException('Partida cancelada');
    }
    if (match.status === MatchStatus.FINISHED) {
      throw new BadRequestException('Partida encerrada');
    }
    if (match.status === MatchStatus.FINALIZED) {
      throw new BadRequestException(
        'A presença fecha quando a partida é finalizada',
      );
    }

    const attendance = await this.attendanceRepo.findOne({
      where: { id: attendanceId, matchId },
    });
    if (!attendance?.guestId) {
      throw new NotFoundException('Convidado não encontrado nesta partida');
    }

    const fee = await this.ensureGuestFeeForAttendance(attendance);
    const settings = await this.ensureSettings();
    const amountCents =
      dto.amountCents ??
      fee.amountCents ??
      (settings.guestFeeCents > 0 ? settings.guestFeeCents : null);

    if (dto.status === GuestFeeStatus.PAID && amountCents == null) {
      throw new BadRequestException(
        'Informe o valor da taxa ou configure o valor padrão do convidado',
      );
    }

    fee.status = dto.status;
    fee.notes = dto.notes ?? fee.notes;
    if (dto.status === GuestFeeStatus.PAID) {
      fee.amountCents = amountCents;
      fee.paidAt = this.parsePaidAt(dto.paidAt ?? fee.paidAt?.toISOString());
    } else if (dto.status === GuestFeeStatus.EXEMPT) {
      fee.amountCents = 0;
      fee.paidAt = null;
    } else {
      fee.amountCents = amountCents;
      fee.paidAt = null;
    }

    const saved = await this.guestFeesRepo.save(fee);
    const full = await this.guestFeesRepo.findOne({
      where: { id: saved.id },
      relations: { match: true, guest: { broughtBy: true } },
    });
    return this.toPublicGuestFee(full!);
  }

  async listGuestFees(year: number, month: number): Promise<PublicGuestFee[]> {
    const matches = await this.matchesRepo.find();
    const matchIds = matches
      .filter((match) => {
        const competence = this.competenceFromDate(match.startsAt);
        return competence.year === year && competence.month === month;
      })
      .map((match) => match.id);

    for (const matchId of matchIds) {
      await this.ensureGuestFeesForMatch(matchId);
    }

    if (matchIds.length === 0) return [];

    const fees = await this.guestFeesRepo.find({
      where: { matchId: In(matchIds) },
      relations: { match: true, guest: { broughtBy: true } },
      order: { createdAt: 'ASC' },
    });
    return fees.map((fee) => this.toPublicGuestFee(fee));
  }

  async getEligibility(
    userId: string,
    year?: number,
    month?: number,
  ): Promise<EligibilityResult> {
    const user = await this.usersService.findById(userId);
    const competence = this.currentCompetence();
    const y = year ?? competence.year;
    const m = month ?? competence.month;

    if (!this.usersService.isAccountActive(user)) {
      return {
        userId,
        eligible: false,
        reason: this.usersService.accessMessage(user),
        year: y,
        month: m,
        status: null,
        exempt: this.isFeeExempt(user.role),
      };
    }

    if (this.isFeeExempt(user.role)) {
      return {
        userId,
        eligible: true,
        reason: `${user.role} isento de mensalidade`,
        year: y,
        month: m,
        status: null,
        exempt: true,
      };
    }

    if (!FEE_ROLES.has(user.role)) {
      return {
        userId,
        eligible: false,
        reason: 'Perfil não elegível para escalação',
        year: y,
        month: m,
        status: null,
        exempt: false,
      };
    }

    const fee = await this.feesRepo.findOne({
      where: { userId, year: y, month: m },
    });

    return this.eligibilityFromFee(user, fee, y, m);
  }

  private eligibilityFromFee(
    user: User,
    fee: MembershipFee | null | undefined,
    year: number,
    month: number,
  ): EligibilityResult {
    if (!this.usersService.isAccountActive(user)) {
      return {
        userId: user.id,
        eligible: false,
        reason: this.usersService.accessMessage(user),
        year,
        month,
        status: fee?.status ?? null,
        exempt: false,
      };
    }

    if (!fee) {
      return {
        userId: user.id,
        eligible: false,
        reason: 'Mensalidade do mês sem registro / pendente',
        year,
        month,
        status: FeeStatus.PENDING,
        exempt: false,
      };
    }

    if (fee.status === FeeStatus.PAID) {
      return {
        userId: user.id,
        eligible: true,
        reason: 'Mensalidade em dia',
        year,
        month,
        status: fee.status,
        exempt: false,
      };
    }

    return {
      userId: user.id,
      eligible: false,
      reason:
        fee.status === FeeStatus.OVERDUE
          ? 'Mensalidade em atraso'
          : 'Mensalidade pendente',
      year,
      month,
      status: fee.status,
      exempt: false,
    };
  }

  async getFeeOrFail(id: string): Promise<MembershipFee> {
    const fee = await this.feesRepo.findOne({ where: { id } });
    if (!fee) throw new NotFoundException('Mensalidade não encontrada');
    return fee;
  }
}
