import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Match } from '../matches/entities/match.entity';
import { MatchesModule } from '../matches/matches.module';
import { BaviController } from './bavi.controller';
import { BaviService } from './bavi.service';
import { BaviEdition } from './entities/bavi-edition.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([BaviEdition, Match]),
    MatchesModule,
  ],
  controllers: [BaviController],
  providers: [BaviService],
  exports: [BaviService],
})
export class BaviModule {}
