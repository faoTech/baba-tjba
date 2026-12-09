import { FeeStatus, UserRole } from '@baba-tjba/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { UpsertFeeDto } from './dto/upsert-fee.dto';
import { MembershipFee } from './entities/membership-fee.entity';

export type PublicFee = {
  id: string;
  userId: string;
  userName?: string;
  year: number;
  month: number;
  status: FeeStatus;
  paidAt: Date | null;
  notes: string | null;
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

const FEE_ROLES = new Set<UserRole>([
  UserRole.ASSOCIADO,
  UserRole.SOCIO_TORCEDOR,
]);

@Injectable()
export class FinanceService {
  constructor(
    @InjectRepository(MembershipFee)
    private readonly feesRepo: Repository<MembershipFee>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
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
      paidAt: fee.paidAt,
      notes: fee.notes,
    };
  }

  currentCompetence(date = new Date()): { year: number; month: number } {
    return { year: date.getFullYear(), month: date.getMonth() + 1 };
  }

  isFeeExempt(role: UserRole): boolean {
    return role === UserRole.GOLEIRO || role === UserRole.DIRETORIA;
  }

  async upsert(dto: UpsertFeeDto): Promise<PublicFee> {
    await this.usersService.findById(dto.userId);

    let fee = await this.feesRepo.findOne({
      where: {
        userId: dto.userId,
        year: dto.year,
        month: dto.month,
      },
    });

    if (!fee) {
      fee = this.feesRepo.create({
        userId: dto.userId,
        year: dto.year,
        month: dto.month,
        status: dto.status,
        notes: dto.notes ?? null,
        paidAt: dto.status === FeeStatus.PAID ? new Date() : null,
      });
    } else {
      fee.status = dto.status;
      fee.notes = dto.notes ?? fee.notes;
      fee.paidAt =
        dto.status === FeeStatus.PAID
          ? (fee.paidAt ?? new Date())
          : null;
    }

    const saved = await this.feesRepo.save(fee);
    const user = await this.usersService.findById(saved.userId);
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

    const feeUsers = await this.usersRepo.find({
      where: [{ role: UserRole.ASSOCIADO }, { role: UserRole.SOCIO_TORCEDOR }],
    });

    const results: PublicFee[] = [];

    for (const user of feeUsers) {
      if (!user.active) continue;

      const fee = await this.feesRepo.findOne({
        where: { userId: user.id, year: y, month: m },
      });

      if (!fee) {
        results.push({
          id: `missing-${user.id}-${y}-${m}`,
          userId: user.id,
          userName: user.name,
          year: y,
          month: m,
          status: FeeStatus.PENDING,
          paidAt: null,
          notes: 'Competência sem registro',
        });
        continue;
      }

      if (fee.status !== FeeStatus.PAID) {
        results.push(this.toPublic(fee, user.name));
      }
    }

    return results.sort((a, b) =>
      (a.userName ?? '').localeCompare(b.userName ?? ''),
    );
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

    if (!user.active) {
      return {
        userId,
        eligible: false,
        reason: 'Usuário inativo',
        year: y,
        month: m,
        status: null,
        exempt: false,
      };
    }

    const fee = await this.feesRepo.findOne({
      where: { userId, year: y, month: m },
    });

    if (!fee) {
      return {
        userId,
        eligible: false,
        reason: 'Mensalidade do mês sem registro / pendente',
        year: y,
        month: m,
        status: FeeStatus.PENDING,
        exempt: false,
      };
    }

    if (fee.status === FeeStatus.PAID) {
      return {
        userId,
        eligible: true,
        reason: 'Mensalidade em dia',
        year: y,
        month: m,
        status: fee.status,
        exempt: false,
      };
    }

    return {
      userId,
      eligible: false,
      reason:
        fee.status === FeeStatus.OVERDUE
          ? 'Mensalidade em atraso'
          : 'Mensalidade pendente',
      year: y,
      month: m,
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
