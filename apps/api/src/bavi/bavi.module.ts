import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Attendance } from '../matches/entities/attendance.entity';
import { MatchEvent } from '../matches/entities/match-event.entity';
import { MatchPlayer } from '../matches/entities/match-player.entity';
import { Match } from '../matches/entities/match.entity';
import { MatchesModule } from '../matches/matches.module';
import { BaviController } from './bavi.controller';
import { BaviService } from './bavi.service';
import { BaviEdition } from './entities/bavi-edition.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BaviEdition,
      Match,
      MatchEvent,
      Attendance,
      MatchPlayer,
    ]),
    MatchesModule,
  ],
  controllers: [BaviController],
  providers: [BaviService],
  exports: [BaviService],
})
export class BaviModule {}
