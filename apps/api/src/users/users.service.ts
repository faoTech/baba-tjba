import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes, randomInt } from 'crypto';
import {
  normalizeBrPhone,
  PlayerPosition,
  UserRole,
} from '@baba-tjba/shared';
import { Repository } from 'typeorm';
import { CompleteOnboardingDto } from './dto/complete-onboarding.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateOwnNameDto } from './dto/update-own-name.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';
import { PlayerProfilesService } from './player-profiles.service';

const BCRYPT_ROUNDS = 10;
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type InviteStatus = 'pendente' | 'primeiro acesso' | 'ativo';

export type PublicUser = {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  active: boolean;
  mustChangePassword: boolean;
  onboardingCompleted: boolean;
  inviteStatus: InviteStatus;
  inviteExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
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
    private readonly profilesService: PlayerProfilesService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.backfillExistingOnboarding();
  }

  toPublic(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      active: user.active,
      mustChangePassword: user.mustChangePassword,
      onboardingCompleted: Boolean(user.onboardingCompletedAt),
      inviteStatus: this.inviteStatus(user),
      inviteExpiresAt: user.inviteExpiresAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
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
    if (dto.active !== undefined) user.active = dto.active;
    const saved = await this.usersRepo.save(user);
    return this.toPublic(saved);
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
    if (!user.active) {
      throw new BadRequestException('Usuário inativo');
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
