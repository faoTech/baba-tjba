import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { FinanceModule } from '../finance/finance.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersModule } from '../users/users.module';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { Attendance } from './entities/attendance.entity';
import { Guest } from './entities/guest.entity';
import { MatchEvent } from './entities/match-event.entity';
import { MatchMotmVote } from './entities/match-motm-vote.entity';
import { MatchPlayer } from './entities/match-player.entity';
import { MatchGoalkeeper } from './entities/match-goalkeeper.entity';
import { Match } from './entities/match.entity';
import { PlayerRating } from './entities/player-rating.entity';
import { Season } from './entities/season.entity';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { LineupController } from './lineup.controller';
import { LineupGateway } from './lineup.gateway';
import { LineupService } from './lineup.service';
import { MatchRealtimeService } from './match-realtime.service';
import { MatchesController } from './matches.controller';
import { MatchesService } from './matches.service';
import { MotmController } from './motm.controller';
import { MotmService } from './motm.service';
import { RankingsController } from './rankings.controller';
import { RankingsService } from './rankings.service';
import { RatingsController } from './ratings.controller';
import { RatingsService } from './ratings.service';
import { SeasonsService } from './seasons.service';
import { ShareService } from './share.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Season,
      Match,
      MatchGoalkeeper,
      Guest,
      Attendance,
      MatchPlayer,
      MatchEvent,
      MatchMotmVote,
      PlayerRating,
    ]),
    UsersModule,
    FinanceModule,
    AuthModule,
    NotificationsModule,
  ],
  controllers: [
    MatchesController,
    AttendanceController,
    LineupController,
    EventsController,
    RatingsController,
    MotmController,
    RankingsController,
  ],
  providers: [
    SeasonsService,
    MatchesService,
    AttendanceService,
    LineupService,
    LineupGateway,
    MatchRealtimeService,
    EventsService,
    RatingsService,
    MotmService,
    RankingsService,
    ShareService,
  ],
  exports: [
    MatchesService,
    AttendanceService,
    SeasonsService,
    LineupService,
    MatchRealtimeService,
    EventsService,
    RatingsService,
    MotmService,
    RankingsService,
    ShareService,
  ],
})
export class MatchesModule {}
