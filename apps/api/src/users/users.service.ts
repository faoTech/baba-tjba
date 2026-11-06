import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { normalizeBrPhone, UserRole } from '@baba-tjba/shared';
import { Repository } from 'typeorm';
import { CreateUserDto } from './dto/create-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';
import { PlayerProfilesService } from './player-profiles.service';

const BCRYPT_ROUNDS = 10;

export type PublicUser = {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    private readonly profilesService: PlayerProfilesService,
  ) {}

  toPublic(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      active: user.active,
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

  async create(dto: CreateUserDto): Promise<PublicUser> {
    const phone = normalizeBrPhone(dto.phone);
    const existing = await this.usersRepo.findOne({ where: { phone } });
    if (existing) {
      throw new ConflictException('Telefone já cadastrado');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = this.usersRepo.create({
      name: dto.name.trim(),
      phone,
      passwordHash,
      role: dto.role,
      active: true,
    });
    const saved = await this.usersRepo.save(user);
    await this.profilesService.ensureForUser(saved.id);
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
}
