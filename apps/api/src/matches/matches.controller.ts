import { MatchStatus, UserRole } from '@baba-tjba/shared';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { AttendanceService } from './attendance.service';
import { CreateMatchDto } from './dto/create-match.dto';
import { UpdateMatchDto } from './dto/update-match.dto';
import { MatchesService } from './matches.service';
import type { PublicMatch } from './matches.service';
import { LineupService } from './lineup.service';
import { MatchRealtimeService } from './match-realtime.service';
import { ShareService } from './share.service';

@ApiTags('matches')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('matches')
export class MatchesController {
  constructor(
    private readonly matchesService: MatchesService,
    private readonly shareService: ShareService,
    private readonly lineupService: LineupService,
    private readonly attendanceService: AttendanceService,
    private readonly realtime: MatchRealtimeService,
  ) {}

  private async broadcastMatch(id: string, match: PublicMatch): Promise<void> {
    this.realtime.emit(id, 'match_updated', match);
    this.realtime.emit(
      id,
      'lineup_state',
      await this.lineupService.getState(id),
    );
  }

  @Get()
  @ApiOkResponse({ description: 'Lista de partidas' })
  list(): Promise<PublicMatch[]> {
    return this.matchesService.list();
  }

  @Get(':id/share-payload')
  @ApiOkResponse({ description: 'Dados para banner/WhatsApp' })
  sharePayload(@Param('id', ParseUUIDPipe) id: string) {
    const appBase =
      process.env.CORS_ORIGIN?.split(',')[0]?.trim() || 'http://localhost:3000';
    return this.shareService.getPayload(id, appBase);
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Detalhe da partida' })
  get(@Param('id', ParseUUIDPipe) id: string): Promise<PublicMatch> {
    return this.matchesService.getPublic(id);
  }

  @Post()
  @Roles(UserRole.DIRETORIA)
  @ApiCreatedResponse({ description: 'Partida criada' })
  create(
    @CurrentUser() user: User,
    @Body() dto: CreateMatchDto,
  ): Promise<PublicMatch> {
    return this.matchesService.create(dto, user.id);
  }

  @Patch(':id')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Partida atualizada' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMatchDto,
  ): Promise<PublicMatch> {
    const before = dto.goalkeeperIds
      ? await this.matchesService.getPublic(id)
      : null;
    const match = await this.matchesService.update(id, dto);
    if (dto.goalkeeperIds && match.status !== MatchStatus.DRAFT && before) {
      const previous = new Set(before.goalkeepers.map((gk) => gk.id));
      const added = dto.goalkeeperIds.filter((userId) => !previous.has(userId));
      await this.attendanceService.ensureDesignatedGoalkeepers(id, added);
    }
    await this.broadcastMatch(id, match);
    if (dto.goalkeeperIds) {
      this.realtime.emit(
        id,
        'attendance_updated',
        await this.attendanceService.listByMatch(id),
      );
    }
    return match;
  }

  @Post(':id/open-attendance')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Abre lista de presença' })
  async openAttendance(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PublicMatch> {
    const match = await this.matchesService.setStatus(
      id,
      MatchStatus.ATTENDANCE,
    );
    await this.attendanceService.ensureDesignatedGoalkeepers(id);
    await this.broadcastMatch(id, match);
    this.realtime.emit(
      id,
      'attendance_updated',
      await this.attendanceService.listByMatch(id),
    );
    return match;
  }

  @Post(':id/start-picking')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Inicia bate de times (status PICKING)' })
  async startPicking(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PublicMatch> {
    await this.lineupService.prepareStartPicking(id);
    const match = await this.matchesService.getPublic(id);
    await this.broadcastMatch(id, match);
    return match;
  }

  @Post(':id/go-live')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Confirma escalação e inicia jogo (LIVE)' })
  async goLive(@Param('id', ParseUUIDPipe) id: string): Promise<PublicMatch> {
    await this.lineupService.assertStartersReady(id);
    const match = await this.matchesService.setStatus(id, MatchStatus.LIVE);
    await this.lineupService.notifyConfirmedLineup(id);
    await this.broadcastMatch(id, match);
    return match;
  }

  @Post(':id/close')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Encerra partida finalizada' })
  async close(@Param('id', ParseUUIDPipe) id: string): Promise<PublicMatch> {
    const match = await this.matchesService.closeMatch(id);
    await this.broadcastMatch(id, match);
    return match;
  }

  @Post(':id/reopen')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Reabre partida encerrada para correção' })
  async reopen(@Param('id', ParseUUIDPipe) id: string): Promise<PublicMatch> {
    const match = await this.matchesService.reopenMatch(id);
    await this.broadcastMatch(id, match);
    return match;
  }
}
