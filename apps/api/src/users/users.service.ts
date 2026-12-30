import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes, randomInt } from 'crypto';
import {
  AccountActionType,
  AccountStatus,
  accountAccessMessage,
  normalizeBrPhone,
  PlayerPosition,
  statusFromAccountAction,
  UserRole,
} from '@baba-tjba/shared';
import { In, Repository } from 'typeorm';
import { AccountActionDto } from './dto/account-action.dto';
import { CompleteOnboardingDto } from './dto/complete-onboarding.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateOwnNameDto } from './dto/update-own-name.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserAccountAction } from './entities/user-account-action.entity';
import { User } from './entities/user.entity';
import { PlayerProfilesService } from './player-profiles.service';

const BCRYPT_ROUNDS = 10;
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const BAHIA_TZ = 'America/Bahia';
const MIGRATION_JUSTIFICATION =
  'Cadastro inativo anterior ao histórico de ações';

export type InviteStatus = 'pendente' | 'primeiro acesso' | 'ativo';

export type PublicUser = {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  active: boolean;
  accountStatus: AccountStatus;
  accountStatusReason: string | null;
  accountStatusChangedAt: Date | null;
  mustChangePassword: boolean;
  onboardingCompleted: boolean;
  inviteStatus: InviteStatus;
  inviteExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicAccountAction = {
  id: string;
  userId: string;
  action: AccountActionType;
  justification: string;
  actorId: string | null;
  actorName: string | null;
  createdAt: Date;
};

export type AccountCompetenceState = {
  accountStatus: AccountStatus;
  accountStatusReason: string | null;
  accountStatusChangedAt: Date | null;
  outsideBilling: boolean;
};

export type CreatedInvite = PublicUser & {
  inviteUrl: string;
  temporaryPin: string;
  inviteExpiresAt: Date;
};

export type PublicInvite = {
  name: string;
  phone: string;
  role: UserRole;
  inviteExpiresAt: Date;
};

export type SeedUserInput = {
  name: string;
  phone: string;
  password: string;
  role: UserRole;
};

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(UserAccountAction)
    private readonly actionsRepo: Repository<UserAccountAction>,
    private readonly profilesService: PlayerProfilesService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.backfillExistingOnboarding();
    await this.backfillAccountStatus();
  }

  toPublic(user: User): PublicUser {
    const accountStatus = user.accountStatus ?? AccountStatus.ACTIVE;
    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      active: user.active,
      accountStatus,
      accountStatusReason: user.accountStatusReason ?? null,
      accountStatusChangedAt: user.accountStatusChangedAt ?? null,
      mustChangePassword: user.mustChangePassword,
      onboardingCompleted: Boolean(user.onboardingCompletedAt),
      inviteStatus: this.inviteStatus(user),
      inviteExpiresAt: user.inviteExpiresAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  accessMessage(user: User): string {
    return accountAccessMessage(user.accountStatus ?? AccountStatus.ACTIVE);
  }

  isAccountActive(user: User): boolean {
    return (
      user.active &&
      (user.accountStatus ?? AccountStatus.ACTIVE) === AccountStatus.ACTIVE
    );
  }

  async findByPhone(phone: string): Promise<User | null> {
    const normalized = normalizeBrPhone(phone);
    return this.usersRepo.findOne({ where: { phone: normalized } });
  }

  async findById(id: string): Promise<User> {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    return user;
  }

  async list(): Promise<PublicUser[]> {
    const users = await this.usersRepo.find({
      order: { name: 'ASC' },
    });
    return users.map((u) => this.toPublic(u));
  }

  async create(dto: CreateUserDto): Promise<CreatedInvite> {
    const phone = normalizeBrPhone(dto.phone);
    const existing = await this.usersRepo.findOne({ where: { phone } });
    if (existing) {
      throw new ConflictException('Telefone já cadastrado');
    }

    const invite = this.buildInvite();
    const user = this.usersRepo.create({
      name: dto.name.trim(),
      phone,
      passwordHash: await bcrypt.hash(invite.temporaryPin, BCRYPT_ROUNDS),
      role: dto.role,
      active: true,
      accountStatus: AccountStatus.ACTIVE,
      accountStatusReason: null,
      accountStatusChangedAt: null,
      mustChangePassword: true,
      onboardingCompletedAt: null,
      inviteTokenHash: invite.tokenHash,
      inviteExpiresAt: invite.expiresAt,
    });
    const saved = await this.usersRepo.save(user);
    await this.profilesService.ensureForUser(saved.id, saved.role);
    if (dto.birthday) {
      await this.profilesService.update(saved.id, { birthday: dto.birthday });
    }
    return {
      ...this.toPublic(saved),
      inviteUrl: this.inviteUrl(invite.token),
      temporaryPin: invite.temporaryPin,
      inviteExpiresAt: invite.expiresAt,
    };
  }

  async createSeedUser(dto: SeedUserInput): Promise<PublicUser> {
    const phone = normalizeBrPhone(dto.phone);
    const existing = await this.usersRepo.findOne({ where: { phone } });
    if (existing) {
      throw new ConflictException('Telefone já cadastrado');
    }

    const user = this.usersRepo.create({
      name: dto.name.trim(),
      phone,
      passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
      role: dto.role,
      active: true,
      accountStatus: AccountStatus.ACTIVE,
      accountStatusReason: null,
      accountStatusChangedAt: null,
      mustChangePassword: false,
      onboardingCompletedAt: new Date(),
      inviteTokenHash: null,
      inviteExpiresAt: null,
    });
    const saved = await this.usersRepo.save(user);
    await this.profilesService.ensureForUser(saved.id, saved.role);
    return this.toPublic(saved);
  }

  async regenerateInvite(id: string): Promise<CreatedInvite> {
    const user = await this.findById(id);
    if (!this.isAccountActive(user)) {
      throw new BadRequestException(this.accessMessage(user));
    }
    if (user.onboardingCompletedAt) {
      throw new BadRequestException(
        'Este usuário já concluiu o primeiro acesso',
      );
    }

    const invite = this.buildInvite();
    user.passwordHash = await bcrypt.hash(invite.temporaryPin, BCRYPT_ROUNDS);
    user.mustChangePassword = true;
    user.inviteTokenHash = invite.tokenHash;
    user.inviteExpiresAt = invite.expiresAt;
    const saved = await this.usersRepo.save(user);
    return {
      ...this.toPublic(saved),
      inviteUrl: this.inviteUrl(invite.token),
      temporaryPin: invite.temporaryPin,
      inviteExpiresAt: invite.expiresAt,
    };
  }

  async getInvite(token: string): Promise<PublicInvite> {
    const user = await this.findByInviteToken(token);
    return {
      name: user.name,
      phone: user.phone,
      role: user.role,
      inviteExpiresAt: user.inviteExpiresAt!,
    };
  }

  async changePassword(
    userId: string,
    password: string,
    confirmPassword: string,
  ): Promise<PublicUser> {
    if (password !== confirmPassword) {
      throw new BadRequestException('As senhas não conferem');
    }
    const user = await this.findById(userId);
    if (!user.mustChangePassword) {
      throw new BadRequestException('A senha já foi definida');
    }
    user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    user.mustChangePassword = false;
    const saved = await this.usersRepo.save(user);
    return this.toPublic(saved);
  }

  async updateOwnName(userId: string, dto: UpdateOwnNameDto): Promise<PublicUser> {
    const user = await this.findById(userId);
    user.name = dto.name.trim();
    const saved = await this.usersRepo.save(user);
    return this.toPublic(saved);
  }

  async completeOnboarding(
    userId: string,
    dto: CompleteOnboardingDto,
  ): Promise<PublicUser> {
    const user = await this.findById(userId);
    if (user.mustChangePassword) {
      throw new BadRequestException('Defina uma senha nova antes de continuar');
    }
    if (user.onboardingCompletedAt) {
      throw new BadRequestException('O primeiro acesso já foi concluído');
    }

    const positions = this.normalizeOnboardingPositions(user.role, dto.positions);
    user.name = dto.name.trim();
    user.onboardingCompletedAt = new Date();
    user.inviteTokenHash = null;
    user.inviteExpiresAt = null;
    const saved = await this.usersRepo.save(user);

    await this.profilesService.update(saved.id, {
      nickname: dto.nickname.trim(),
      birthday: dto.birthday,
      positions,
      heartTeam: dto.heartTeam,
    });

    return this.toPublic(saved);
  }

  async update(id: string, dto: UpdateUserDto): Promise<PublicUser> {
    const user = await this.findById(id);
    if (dto.name !== undefined) user.name = dto.name.trim();
    if (dto.role !== undefined) user.role = dto.role;
    if (dto.active !== undefined) {
      throw new BadRequestException(
        'Use as ações de conta para banir, cancelar, congelar ou reativar',
      );
    }
    const saved = await this.usersRepo.save(user);
    return this.toPublic(saved);
  }

  async applyAccountAction(
    actor: User,
    userId: string,
    dto: AccountActionDto,
  ): Promise<PublicUser> {
    const justification = dto.justification.trim();
    if (justification.length < 3) {
      throw new BadRequestException('Informe a justificativa');
    }
    if (actor.id === userId) {
      throw new ForbiddenException(
        'A diretoria não pode aplicar esta ação na própria conta',
      );
    }

    const user = await this.findById(userId);
    if (user.role === UserRole.DIRETORIA) {
      throw new ForbiddenException('Ações de conta não se aplicam à diretoria');
    }

    const current = user.accountStatus ?? AccountStatus.ACTIVE;
    if (dto.action === AccountActionType.REACTIVATE) {
      if (current === AccountStatus.ACTIVE) {
        throw new BadRequestException('Esta conta já está ativa');
      }
    } else if (current !== AccountStatus.ACTIVE) {
      throw new BadRequestException(
        'Reative a conta antes de aplicar outra ação',
      );
    }

    const nextStatus = statusFromAccountAction(dto.action);
    const changedAt = new Date();
    user.accountStatus = nextStatus;
    user.accountStatusReason = justification;
    user.accountStatusChangedAt = changedAt;
    user.active = nextStatus === AccountStatus.ACTIVE;
    const saved = await this.usersRepo.save(user);

    await this.actionsRepo.save(
      this.actionsRepo.create({
        userId: saved.id,
        actorId: actor.id,
        action: dto.action,
        justification,
      }),
    );

    return this.toPublic(saved);
  }

  async listAccountActions(userId: string): Promise<PublicAccountAction[]> {
    await this.findById(userId);
    const rows = await this.actionsRepo.find({
      where: { userId },
      relations: { actor: true },
      order: { createdAt: 'DESC' },
    });
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      action: row.action,
      justification: row.justification,
      actorId: row.actorId,
      actorName: row.actor?.name ?? (row.actorId ? null : 'Sistema'),
      createdAt: row.createdAt,
    }));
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

  async accountStatesAt(
    userIds: string[],
    year: number,
    month: number,
  ): Promise<Map<string, AccountCompetenceState>> {
    const result = new Map<string, AccountCompetenceState>();
    if (userIds.length === 0) return result;

    const [users, actions] = await Promise.all([
      this.usersRepo.find({ where: { id: In(userIds) } }),
      this.actionsRepo.find({
        where: { userId: In(userIds) },
        order: { createdAt: 'ASC' },
      }),
    ]);
    const actionsByUser = new Map<string, UserAccountAction[]>();
    for (const action of actions) {
      const list = actionsByUser.get(action.userId) ?? [];
      list.push(action);
      actionsByUser.set(action.userId, list);
    }

    const viewed = year * 12 + month;
    for (const user of users) {
      const history = actionsByUser.get(user.id) ?? [];
      let status = AccountStatus.ACTIVE;
      let reason: string | null = null;
      let changedAt: Date | null = null;

      if (history.length === 0) {
        const current = user.accountStatus ?? AccountStatus.ACTIVE;
        if (current !== AccountStatus.ACTIVE) {
          const changed = user.accountStatusChangedAt
            ? this.competenceFromDate(user.accountStatusChangedAt)
            : { year, month };
          if (changed.year * 12 + changed.month <= viewed) {
            status = current;
            reason = user.accountStatusReason ?? null;
            changedAt = user.accountStatusChangedAt ?? null;
          }
        }
      } else {
        for (const action of history) {
          const competence = this.competenceFromDate(action.createdAt);
          if (competence.year * 12 + competence.month > viewed) break;
          status = statusFromAccountAction(action.action);
          reason = action.justification;
          changedAt = action.createdAt;
        }
      }

      result.set(user.id, {
        accountStatus: status,
        accountStatusReason: reason,
        accountStatusChangedAt: changedAt,
        outsideBilling: status !== AccountStatus.ACTIVE,
      });
    }

    return result;
  }

  async resetPassword(id: string, dto: ResetPasswordDto): Promise<void> {
    const user = await this.findById(id);
    user.passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    await this.usersRepo.save(user);
  }

  async validatePassword(user: User, password: string): Promise<boolean> {
    return bcrypt.compare(password, user.passwordHash);
  }

  async countByRole(role: UserRole): Promise<number> {
    return this.usersRepo.count({ where: { role } });
  }

  private async backfillAccountStatus(): Promise<void> {
    const inactive = await this.usersRepo.find({ where: { active: false } });
    for (const user of inactive) {
      const status = user.accountStatus ?? AccountStatus.ACTIVE;
      if (status !== AccountStatus.ACTIVE) continue;

      const changedAt = user.updatedAt ?? new Date();
      user.accountStatus = AccountStatus.CANCELLED;
      user.accountStatusReason = MIGRATION_JUSTIFICATION;
      user.accountStatusChangedAt = changedAt;
      user.active = false;
      await this.usersRepo.save(user);

      const existing = await this.actionsRepo.count({
        where: { userId: user.id },
      });
      if (existing === 0) {
        await this.actionsRepo.save(
          this.actionsRepo.create({
            userId: user.id,
            actorId: null,
            action: AccountActionType.CANCEL,
            justification: MIGRATION_JUSTIFICATION,
          }),
        );
      }
    }
  }

  private async backfillExistingOnboarding(): Promise<void> {
    await this.usersRepo
      .createQueryBuilder()
      .update(User)
      .set({ onboardingCompletedAt: () => 'NOW()' })
      .where('onboarding_completed_at IS NULL')
      .andWhere('must_change_password = false')
      .andWhere('invite_token_hash IS NULL')
      .execute();
  }

  private inviteStatus(user: User): InviteStatus {
    if (user.onboardingCompletedAt) return 'ativo';
    if (!user.mustChangePassword) return 'primeiro acesso';
    return 'pendente';
  }

  private buildInvite(): {
    token: string;
    tokenHash: string;
    temporaryPin: string;
    expiresAt: Date;
  } {
    const token = randomBytes(24).toString('hex');
    return {
      token,
      tokenHash: this.hashInviteToken(token),
      temporaryPin: String(randomInt(0, 1_000_000)).padStart(6, '0'),
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    };
  }

  private hashInviteToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private inviteUrl(token: string): string {
    const origin =
      this.config.get<string>('CORS_ORIGIN', 'http://localhost:3000')
        ?.split(',')[0]
        ?.trim() || 'http://localhost:3000';
    return `${origin.replace(/\/$/, '')}/primeiro-acesso/${token}`;
  }

  private async findByInviteToken(token: string): Promise<User> {
    const trimmed = token.trim();
    if (!trimmed) {
      throw new BadRequestException('Convite inválido');
    }
    const user = await this.usersRepo.findOne({
      where: { inviteTokenHash: this.hashInviteToken(trimmed) },
    });
    if (!user || user.onboardingCompletedAt) {
      throw new BadRequestException('Convite inválido');
    }
    if (!user.inviteExpiresAt || user.inviteExpiresAt.getTime() < Date.now()) {
      throw new BadRequestException(
        'Este convite expirou. Peça um novo link à diretoria.',
      );
    }
    if (!this.isAccountActive(user)) {
      throw new BadRequestException(this.accessMessage(user));
    }
    return user;
  }

  private normalizeOnboardingPositions(
    role: UserRole,
    positions: PlayerPosition[],
  ): PlayerPosition[] {
    const unique = [...new Set(positions)];
    if (unique.length > 3) {
      throw new BadRequestException('No máximo 3 posições');
    }

    if (role === UserRole.SOCIO_TORCEDOR) {
      if (unique.length > 0) {
        throw new BadRequestException(
          'Sócio-torcedor não informa posição',
        );
      }
      return [];
    }

    if (role === UserRole.GOLEIRO) {
      const withGk = unique.includes(PlayerPosition.GK)
        ? unique
        : [PlayerPosition.GK, ...unique];
      if (withGk.length > 3) {
        throw new BadRequestException('No máximo 3 posições');
      }
      return withGk;
    }

    if (unique.length < 1) {
      throw new BadRequestException('Escolha pelo menos 1 posição');
    }
    return unique;
  }
}
