import { UserRole } from '@baba-tjba/shared';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { User } from '../users/entities/user.entity';
import { UpsertRatingDto } from './dto/upsert-rating.dto';
import { RatingsService } from './ratings.service';
import type { PublicRating } from './ratings.service';

@ApiTags('ratings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('matches/:matchId/ratings')
export class RatingsController {
  constructor(private readonly ratingsService: RatingsService) {}

  @Get()
  @ApiOkResponse({ description: 'Notas da partida' })
  list(
    @Param('matchId', ParseUUIDPipe) matchId: string,
  ): Promise<PublicRating[]> {
    return this.ratingsService.list(matchId);
  }

  @Post()
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Lança ou atualiza nota' })
  upsert(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: UpsertRatingDto,
  ): Promise<PublicRating> {
    return this.ratingsService.upsert(matchId, dto, user.id);
  }
}
