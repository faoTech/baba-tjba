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

  async ensureYear(year: number): Promise<Season> {
    let season = await this.seasonsRepo.findOne({ where: { year } });
    if (!season) {
      season = this.seasonsRepo.create({ year, active: true });
      season = await this.seasonsRepo.save(season);
    }
    return season;
  }
}
