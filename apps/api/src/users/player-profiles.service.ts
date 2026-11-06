import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { HeartTeam, PlayerPosition } from '@baba-tjba/shared';
import { Repository } from 'typeorm';
import { UpdatePlayerProfileDto } from './dto/update-player-profile.dto';
import { PlayerProfile } from './entities/player-profile.entity';

export type PublicPlayerProfile = {
  id: string;
  userId: string;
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
      positions: profile.positions ?? [],
      heartTeam: profile.heartTeam,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
  }

  async ensureForUser(userId: string): Promise<PlayerProfile> {
    let profile = await this.profilesRepo.findOne({ where: { userId } });
    if (!profile) {
      profile = this.profilesRepo.create({
        userId,
        positions: [],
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

  async update(
    userId: string,
    dto: UpdatePlayerProfileDto,
  ): Promise<PublicPlayerProfile> {
    const profile = await this.ensureForUser(userId);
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
