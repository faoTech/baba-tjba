import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Season } from './entities/season.entity';

@Injectable()
export class SeasonsService {
  constructor(
    @InjectRepository(Season)
    private readonly seasonsRepo: Repository<Season>,
  ) {}

  findByYear(year: number): Promise<Season | null> {
    return this.seasonsRepo.findOne({ where: { year } });
  }

  /** Anos disponíveis: temporadas existentes, o ano atual e o anterior. */
  async listYears(): Promise<number[]> {
    const current = new Date().getFullYear();
    const seasons = await this.seasonsRepo.find({ select: { year: true } });
    return [...new Set([current, current - 1, ...seasons.map((s) => s.year)])].sort(
      (a, b) => b - a,
    );
  }

  async ensureYear(year: number): Promise<Season> {
    let season = await this.seasonsRepo.findOne({ where: { year } });
    if (!season) {
      season = this.seasonsRepo.create({ year, active: true });
      season = await this.seasonsRepo.save(season);
    }
    return season;
  }
}
