import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Birthday, HeartTeam, PlayerPosition, UserRole } from '@baba-tjba/shared';
import { In, Repository } from 'typeorm';
import { UpdatePlayerProfileDto } from './dto/update-player-profile.dto';
import { PlayerProfile } from './entities/player-profile.entity';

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

  async ensureForUser(
    userId: string,
    role?: UserRole,
  ): Promise<PlayerProfile> {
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
    return this.toPublic(profile);
  }

  async positionsByUserIds(
    userIds: string[],
  ): Promise<Map<string, PlayerPosition[]>> {
    if (userIds.length === 0) return new Map();
    const rows = await this.profilesRepo.find({
      where: { userId: In(userIds) },
    });
    const map = new Map<string, PlayerPosition[]>();
    for (const id of userIds) map.set(id, []);
    for (const row of rows) {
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
      profile.positions = dto.positions;
    }
    if (dto.heartTeam !== undefined) {
      profile.heartTeam = dto.heartTeam;
    }
    const saved = await this.profilesRepo.save(profile);
    return this.toPublic(saved);
  }
}
