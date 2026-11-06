import {
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RankingsService } from './rankings.service';

@ApiTags('rankings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('rankings')
export class RankingsController {
  constructor(private readonly rankingsService: RankingsService) {}

  @Get()
  @ApiQuery({ name: 'year', required: false })
  @ApiOkResponse({ description: 'Rankings da season' })
  overview(@Query('year') year?: string) {
    return this.rankingsService.overview(
      year ? Number(year) : undefined,
    );
  }
}
