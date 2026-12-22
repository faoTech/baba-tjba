import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Attendance } from '../matches/entities/attendance.entity';
import { Match } from '../matches/entities/match.entity';
import { User } from '../users/entities/user.entity';
import { UsersModule } from '../users/users.module';
import { FinanceSettings } from './entities/finance-settings.entity';
import { GuestFee } from './entities/guest-fee.entity';
import { MembershipFee } from './entities/membership-fee.entity';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MembershipFee,
      User,
      FinanceSettings,
      GuestFee,
      Attendance,
      Match,
    ]),
    UsersModule,
  ],
  controllers: [FinanceController],
  providers: [FinanceService],
  exports: [FinanceService],
})
export class FinanceModule {}
