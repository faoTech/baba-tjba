import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { User } from '../users/entities/user.entity';
import { CastMotmVoteDto } from './dto/cast-motm-vote.dto';
import { MotmService } from './motm.service';
import type { MotmState } from './motm.service';

@ApiTags('motm')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('matches/:matchId/motm')
export class MotmController {
  constructor(private readonly motmService: MotmService) {}

  @Get()
  @ApiOkResponse({ description: 'Estado da votação de melhor em campo' })
  getState(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
  ): Promise<MotmState> {
    return this.motmService.getState(matchId, user.id);
  }

  @Post()
  @ApiOkResponse({ description: 'Registra ou troca o voto de melhor em campo' })
  castVote(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: CastMotmVoteDto,
  ): Promise<MotmState> {
    return this.motmService.castVote(matchId, user.id, dto);
  }
}
