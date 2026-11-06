import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MatchesModule } from '../matches/matches.module';
import { UsersModule } from '../users/users.module';
import { AwardsController } from './awards.controller';
import { AwardsService } from './awards.service';
import { AwardVote } from './entities/award-vote.entity';
import { SeasonAward } from './entities/season-award.entity';
import { VotingSession } from './entities/voting-session.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([VotingSession, AwardVote, SeasonAward]),
    UsersModule,
    MatchesModule,
  ],
  controllers: [AwardsController],
  providers: [AwardsService],
  exports: [AwardsService],
})
export class AwardsModule {}
