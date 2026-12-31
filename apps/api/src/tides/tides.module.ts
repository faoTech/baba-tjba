import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TideMonthCache } from './entities/tide-month-cache.entity';
import { TidesController } from './tides.controller';
import { TidesService } from './tides.service';

@Module({
  imports: [TypeOrmModule.forFeature([TideMonthCache])],
  controllers: [TidesController],
  providers: [TidesService],
})
export class TidesModule {}
