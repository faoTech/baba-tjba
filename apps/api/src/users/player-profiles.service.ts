import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Birthday,
  HeartTeam,
  PlayerPosition,
  UserRole,
} from '@baba-tjba/shared';
import { In, Repository } from 'typeorm';
import { UpdatePlayerProfileDto } from './dto/update-player-profile.dto';
import { PlayerProfile } from './entities/player-profile.entity';
import { User } from './entities/user.entity';

export type PublicPlayerProfile = {
  id: string;
  userId: string;
  nickname: string | null;
  birthday: Birthday | null;
  shirtNumber: number | null;
  baviShirtNumber: number | null;
  positions: PlayerPosition[];
  heartTeam: HeartTeam | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class PlayerProfilesService {
  constructor(
    @InjectRepository(PlayerProfile)
    private readonly profilesRepo: Repository<PlayerProfile>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  toPublic(profile: PlayerProfile): PublicPlayerProfile {
    return {
      id: profile.id,
      userId: profile.userId,
      nickname: profile.nickname,
      birthday:
        profile.birthdayDay != null && profile.birthdayMonth != null
          ? { day: profile.birthdayDay, month: profile.birthdayMonth }
          : null,
      shirtNumber: profile.shirtNumber,
      baviShirtNumber: profile.baviShirtNumber,
      positions: profile.positions ?? [],
      heartTeam: profile.heartTeam,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
  }

  async ensureForUser(userId: string, role?: UserRole): Promise<PlayerProfile> {
    let profile = await this.profilesRepo.findOne({ where: { userId } });
    if (!profile) {
      profile = this.profilesRepo.create({
        userId,
        nickname: null,
        birthdayDay: null,
        birthdayMonth: null,
        shirtNumber: null,
        baviShirtNumber: null,
        positions: role === UserRole.GOLEIRO ? [PlayerPosition.GK] : [],
        heartTeam: null,
      });
      profile = await this.profilesRepo.save(profile);
    }
    return profile;
  }

  async getByUserId(userId: string): Promise<PublicPlayerProfile> {
    const profile = await this.ensureForUser(userId);
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (
      user?.role === UserRole.GOLEIRO &&
      (profile.positions.length !== 1 ||
        profile.positions[0] !== PlayerPosition.GK)
    ) {
      profile.positions = [PlayerPosition.GK];
      await this.profilesRepo.save(profile);
    }
    return this.toPublic(profile);
  }

  async lineupProfilesByUserIds(userIds: string[]): Promise<
    Map<
      string,
      {
        nickname: string | null;
        shirtNumber: number | null;
        baviShirtNumber: number | null;
        positions: PlayerPosition[];
      }
    >
  > {
    const map = new Map<
      string,
      {
        nickname: string | null;
        shirtNumber: number | null;
        baviShirtNumber: number | null;
        positions: PlayerPosition[];
      }
    >();
    if (userIds.length === 0) return map;

    const [rows, users] = await Promise.all([
      this.profilesRepo.find({
        where: { userId: In(userIds) },
      }),
      this.usersRepo.find({ where: { id: In(userIds) } }),
    ]);
    const goleiroIds = new Set(
      users
        .filter((user) => user.role === UserRole.GOLEIRO)
        .map((user) => user.id),
    );
    for (const id of userIds) {
      map.set(id, {
        nickname: null,
        shirtNumber: null,
        baviShirtNumber: null,
        positions: goleiroIds.has(id) ? [PlayerPosition.GK] : [],
      });
    }
    for (const row of rows) {
      map.set(row.userId, {
        nickname: row.nickname?.trim() ? row.nickname.trim() : null,
        shirtNumber: row.shirtNumber,
        baviShirtNumber: row.baviShirtNumber,
        positions: goleiroIds.has(row.userId)
          ? [PlayerPosition.GK]
          : (row.positions ?? []),
      });
    }
    return map;
  }

  async positionsByUserIds(
    userIds: string[],
  ): Promise<Map<string, PlayerPosition[]>> {
    if (userIds.length === 0) return new Map();
    const [rows, users] = await Promise.all([
      this.profilesRepo.find({
        where: { userId: In(userIds) },
      }),
      this.usersRepo.find({ where: { id: In(userIds) } }),
    ]);
    const goleiroIds = new Set(
      users
        .filter((user) => user.role === UserRole.GOLEIRO)
        .map((user) => user.id),
    );
    const map = new Map<string, PlayerPosition[]>();
    for (const id of userIds) {
      map.set(id, goleiroIds.has(id) ? [PlayerPosition.GK] : []);
    }
    for (const row of rows) {
      if (goleiroIds.has(row.userId)) continue;
      map.set(row.userId, row.positions ?? []);
    }
    return map;
  }

  async update(
    userId: string,
    dto: UpdatePlayerProfileDto,
  ): Promise<PublicPlayerProfile> {
    const profile = await this.ensureForUser(userId);
    if (dto.nickname !== undefined) {
      const nickname = dto.nickname?.trim() ?? '';
      profile.nickname = nickname ? nickname : null;
    }
    if (dto.birthday !== undefined) {
      profile.birthdayDay = dto.birthday?.day ?? null;
      profile.birthdayMonth = dto.birthday?.month ?? null;
    }
    if (dto.shirtNumber !== undefined) {
      profile.shirtNumber = dto.shirtNumber;
    }
    if (dto.baviShirtNumber !== undefined) {
      profile.baviShirtNumber = dto.baviShirtNumber;
    }
    if (dto.positions !== undefined) {
      const user = await this.usersRepo.findOne({ where: { id: userId } });
      profile.positions =
        user?.role === UserRole.GOLEIRO ? [PlayerPosition.GK] : dto.positions;
    }
    if (dto.heartTeam !== undefined) {
      profile.heartTeam = dto.heartTeam;
    }
    const saved = await this.profilesRepo.save(profile);
    return this.toPublic(saved);
  }
}
