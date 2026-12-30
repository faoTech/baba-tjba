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
import { CreateMatchDto } from './dto/create-match.dto';
import { UpdateMatchDto } from './dto/update-match.dto';
import { MatchesService } from './matches.service';
import type { PublicMatch } from './matches.service';
import { LineupService } from './lineup.service';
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
  ) {}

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
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMatchDto,
  ): Promise<PublicMatch> {
    return this.matchesService.update(id, dto);
  }

  @Post(':id/open-attendance')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Abre lista de presença' })
  openAttendance(@Param('id', ParseUUIDPipe) id: string): Promise<PublicMatch> {
    return this.matchesService.setStatus(id, MatchStatus.ATTENDANCE);
  }

  @Post(':id/start-picking')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Inicia bate de times (status PICKING)' })
  async startPicking(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PublicMatch> {
    await this.lineupService.prepareStartPicking(id);
    return this.matchesService.getPublic(id);
  }

  @Post(':id/go-live')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Confirma escalação e inicia jogo (LIVE)' })
  async goLive(@Param('id', ParseUUIDPipe) id: string): Promise<PublicMatch> {
    await this.lineupService.assertStartersReady(id);
    return this.matchesService.setStatus(id, MatchStatus.LIVE);
  }
}
