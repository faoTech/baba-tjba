import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlayerProfile } from './entities/player-profile.entity';
import { UserAccountAction } from './entities/user-account-action.entity';
import { User } from './entities/user.entity';
import { PlayerProfilesService } from './player-profiles.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, PlayerProfile, UserAccountAction])],
  controllers: [UsersController],
  providers: [UsersService, PlayerProfilesService],
  exports: [UsersService, PlayerProfilesService],
})
export class UsersModule {}
