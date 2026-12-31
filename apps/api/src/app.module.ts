import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Announcement } from './announcements/entities/announcement.entity';
import { AnnouncementsModule } from './announcements/announcements.module';
import { AuthModule } from './auth/auth.module';
import { AwardVote } from './awards/entities/award-vote.entity';
import { SeasonAward } from './awards/entities/season-award.entity';
import { VotingSession } from './awards/entities/voting-session.entity';
import { AwardsModule } from './awards/awards.module';
import { BaviEdition } from './bavi/entities/bavi-edition.entity';
import { BaviModule } from './bavi/bavi.module';
import { FinanceSettings } from './finance/entities/finance-settings.entity';
import { GuestFee } from './finance/entities/guest-fee.entity';
import { MembershipFee } from './finance/entities/membership-fee.entity';
import { FinanceModule } from './finance/finance.module';
import { HealthController } from './health/health.controller';
import { Attendance } from './matches/entities/attendance.entity';
import { Guest } from './matches/entities/guest.entity';
import { MatchEvent } from './matches/entities/match-event.entity';
import { MatchMotmVote } from './matches/entities/match-motm-vote.entity';
import { MatchPlayer } from './matches/entities/match-player.entity';
import { MatchGoalkeeper } from './matches/entities/match-goalkeeper.entity';
import { Match } from './matches/entities/match.entity';
import { PlayerRating } from './matches/entities/player-rating.entity';
import { Season } from './matches/entities/season.entity';
import { MatchesModule } from './matches/matches.module';
import { Notification } from './notifications/entities/notification.entity';
import { NotificationsModule } from './notifications/notifications.module';
import { SeedModule } from './seed/seed.module';
import { TideMonthCache } from './tides/entities/tide-month-cache.entity';
import { TidesModule } from './tides/tides.module';
import { PlayerProfile } from './users/entities/player-profile.entity';
import { UserAccountAction } from './users/entities/user-account-action.entity';
import { User } from './users/entities/user.entity';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const databaseUrl = resolveDatabaseUrl(config);
        const useSsl =
          config.get<string>('DATABASE_SSL') === 'true' ||
          /neon\.tech|sslmode=require/i.test(databaseUrl);

        return {
          type: 'postgres',
          url: databaseUrl,
          ssl: useSsl ? { rejectUnauthorized: false } : undefined,
          entities: [
            User,
            PlayerProfile,
            UserAccountAction,
            MembershipFee,
            FinanceSettings,
            GuestFee,
            Season,
            Match,
            MatchGoalkeeper,
            Guest,
            Attendance,
            MatchPlayer,
            MatchEvent,
            MatchMotmVote,
            PlayerRating,
            BaviEdition,
            VotingSession,
            AwardVote,
            SeasonAward,
            Announcement,
            Notification,
            TideMonthCache,
          ],
          autoLoadEntities: true,
          synchronize: config.get<string>('TYPEORM_SYNC', 'false') === 'true',
          // Horários independem do fuso da sessão do Postgres.
          extra: {
            options: '-c timezone=UTC',
            // Pool pequeno: Neon + Vercel Function reaproveitam poucas conexões.
            max: Number(
              config.get('PG_POOL_MAX') ?? (process.env.VERCEL ? 2 : 10),
            ),
          },
        };
      },
    }),
    UsersModule,
    AuthModule,
    FinanceModule,
    MatchesModule,
    BaviModule,
    AwardsModule,
    NotificationsModule,
    AnnouncementsModule,
    TidesModule,
    SeedModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

function isLocalDatabaseUrl(url: string): boolean {
  return /localhost|127\.0\.0\.1/i.test(url);
}

function resolveDatabaseUrl(config: ConfigService): string {
  const candidates = [
    config.get<string>('DATABASE_URL'),
    config.get<string>('POSTGRES_URL'),
    config.get<string>('POSTGRES_PRISMA_URL'),
    config.get<string>('DATABASE_URL_UNPOOLED'),
    config.get<string>('POSTGRES_URL_NON_POOLING'),
  ]
    .map((value) => value?.trim() ?? '')
    .filter((value) => value.length > 0);

  if (process.env.VERCEL) {
    const remote = candidates.find((value) => !isLocalDatabaseUrl(value));
    if (!remote) {
      throw new Error(
        'DATABASE_URL do Neon ausente na Vercel. A API não usa Postgres local em produção.',
      );
    }
    return remote;
  }

  return candidates[0] ?? '';
}
