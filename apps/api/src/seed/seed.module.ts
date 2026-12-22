import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module';
import { UsersModule } from '../users/users.module';
import { SeedService } from './seed.service';

@Module({
  imports: [UsersModule, FinanceModule],
  providers: [SeedService],
})
export class SeedModule {}
