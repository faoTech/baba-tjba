import { UserRole } from '@baba-tjba/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { User } from '../users/entities/user.entity';
import { CreateMatchEventDto } from './dto/create-match-event.dto';
import { EventsService } from './events.service';
import type { MatchScoreboard, PublicMatchEvent } from './events.service';
import { MatchRealtimeService } from './match-realtime.service';
import { MatchesService } from './matches.service';

@ApiTags('events')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('matches/:matchId')
export class EventsController {
  constructor(
    private readonly eventsService: EventsService,
    private readonly matchesService: MatchesService,
    private readonly realtime: MatchRealtimeService,
  ) {}

  private async broadcastScoreboard(matchId: string): Promise<MatchScoreboard> {
    const board = await this.eventsService.scoreboard(matchId);
    this.realtime.emit(matchId, 'scoreboard_updated', board);
    this.realtime.emit(
      matchId,
      'match_updated',
      await this.matchesService.getPublic(matchId),
    );
    return board;
  }

  @Get('scoreboard')
  @ApiOkResponse({ description: 'Placar e eventos' })
  scoreboard(
    @Param('matchId', ParseUUIDPipe) matchId: string,
  ): Promise<MatchScoreboard> {
    return this.eventsService.scoreboard(matchId);
  }

  @Get('events')
  @ApiOkResponse({ description: 'Lista de eventos' })
  list(
    @Param('matchId', ParseUUIDPipe) matchId: string,
  ): Promise<PublicMatchEvent[]> {
    return this.eventsService.list(matchId);
  }

  @Post('events')
  @Roles(UserRole.DIRETORIA)
  @ApiCreatedResponse({ description: 'Evento criado' })
  async create(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: CreateMatchEventDto,
  ): Promise<PublicMatchEvent> {
    const event = await this.eventsService.create(matchId, dto, user.id);
    await this.broadcastScoreboard(matchId);
    return event;
  }

  @Delete('events/:eventId')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Evento removido' })
  async remove(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<{ ok: true }> {
    await this.eventsService.remove(matchId, eventId);
    await this.broadcastScoreboard(matchId);
    return { ok: true };
  }

  @Post('finish')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Finaliza partida' })
  async finish(
    @Param('matchId', ParseUUIDPipe) matchId: string,
  ): Promise<MatchScoreboard> {
    await this.eventsService.finishMatch(matchId);
    return this.broadcastScoreboard(matchId);
  }
}
