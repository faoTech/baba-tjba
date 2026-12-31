import { TeamColor, UserRole } from '@baba-tjba/shared';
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
  ApiOkResponse,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { User } from '../users/entities/user.entity';
import { LineupService } from './lineup.service';
import type { LineupState } from './lineup.service';
import { MatchRealtimeService } from './match-realtime.service';
import { MatchesService } from './matches.service';

class PickPlayerDto {
  @ApiProperty()
  @IsUUID()
  attendanceId!: string;

  @ApiProperty({ enum: TeamColor })
  @IsEnum(TeamColor)
  team!: TeamColor;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  slot?: string | null;
}

class MoveCaptainDto {
  @ApiProperty({ enum: TeamColor })
  @IsEnum(TeamColor)
  team!: TeamColor;

  @ApiProperty()
  @IsString()
  slot!: string;
}

class TeamOnlyDto {
  @ApiProperty({ enum: TeamColor })
  @IsEnum(TeamColor)
  team!: TeamColor;
}

class MoveSlotDto {
  @ApiProperty({ enum: TeamColor })
  @IsEnum(TeamColor)
  team!: TeamColor;

  @ApiProperty()
  @IsString()
  fromSlot!: string;

  @ApiProperty()
  @IsString()
  toSlot!: string;
}

class TeamTacticDto {
  @ApiProperty({ enum: TeamColor })
  @IsEnum(TeamColor)
  team!: TeamColor;

  @ApiProperty({ example: '4-3-3' })
  @IsString()
  tactic!: string;
}

class SetTacticDto {
  @ApiProperty({ example: '4-3-3' })
  @IsString()
  tactic!: string;
}

@ApiTags('lineup')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('matches/:matchId/lineup')
export class LineupController {
  constructor(
    private readonly lineupService: LineupService,
    private readonly realtime: MatchRealtimeService,
    private readonly matchesService: MatchesService,
  ) {}

  @Get()
  @ApiOkResponse({ description: 'Snapshot da escalação' })
  getState(
    @Param('matchId', ParseUUIDPipe) matchId: string,
  ): Promise<LineupState> {
    return this.lineupService.getState(matchId);
  }

  @Post('coin-toss')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Sorteia moeda e define primeira escolha' })
  async coinToss(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
  ): Promise<LineupState> {
    const state = await this.lineupService.coinToss(matchId, user);
    this.realtime.emit(matchId, 'lineup_state', state);
    this.realtime.emit(
      matchId,
      'match_updated',
      await this.matchesService.getPublic(matchId),
    );
    return state;
  }

  @Post('team-tactic')
  @ApiOkResponse({ description: 'Confirma tática de um time' })
  async teamTactic(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: TeamTacticDto,
  ): Promise<LineupState> {
    const state = await this.lineupService.confirmTeamTactic(
      matchId,
      dto.team,
      dto.tactic,
      user,
    );
    this.realtime.emit(matchId, 'lineup_state', state);
    this.realtime.emit(matchId, 'tactic_changed', {
      team: dto.team,
      tactic: dto.tactic,
    });
    return state;
  }

  @Post('team-tactic-preview')
  @ApiOkResponse({ description: 'Atualiza a tática ainda não confirmada' })
  async teamTacticPreview(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: TeamTacticDto,
  ): Promise<LineupState> {
    const state = await this.lineupService.previewTeamTactic(
      matchId,
      dto.team,
      dto.tactic,
      user,
    );
    this.realtime.emit(matchId, 'lineup_state', state);
    this.realtime.emit(matchId, 'tactic_changed', {
      team: dto.team,
      tactic: dto.tactic,
    });
    return state;
  }

  @Post('confirm-team')
  @ApiOkResponse({ description: 'Confirma a escalação de um time' })
  async confirmTeam(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: TeamOnlyDto,
  ): Promise<LineupState> {
    const state = await this.lineupService.confirmTeamLineup(
      matchId,
      dto.team,
      user,
    );
    this.realtime.emit(matchId, 'lineup_state', state);
    return state;
  }

  @Post('reopen-team')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Reabre a escalação de um time' })
  async reopenTeam(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: TeamOnlyDto,
  ): Promise<LineupState> {
    const state = await this.lineupService.reopenTeamLineup(
      matchId,
      dto.team,
      user,
    );
    this.realtime.emit(matchId, 'lineup_state', state);
    return state;
  }

  @Post('pick')
  @ApiOkResponse({ description: 'Escolhe jogador (REST; preferir WS)' })
  async pick(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: PickPlayerDto,
  ): Promise<LineupState> {
    const state = await this.lineupService.pickPlayer(
      matchId,
      dto.attendanceId,
      dto.team,
      user,
      dto.slot,
    );
    this.realtime.emit(matchId, 'lineup_state', state);
    return state;
  }

  @Post('move-captain')
  @ApiOkResponse({ description: 'Move o capitão para outra vaga livre' })
  async moveCaptain(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: MoveCaptainDto,
  ): Promise<LineupState> {
    const state = await this.lineupService.moveCaptain(
      matchId,
      dto.team,
      dto.slot,
      user,
    );
    this.realtime.emit(matchId, 'lineup_state', state);
    return state;
  }

  @Post('move-slot')
  @ApiOkResponse({ description: 'Move ou troca um jogador de posição' })
  async moveSlot(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: MoveSlotDto,
  ): Promise<LineupState> {
    const state = await this.lineupService.moveSlot(
      matchId,
      dto.team,
      dto.fromSlot,
      dto.toSlot,
      user,
    );
    this.realtime.emit(matchId, 'lineup_state', state);
    return state;
  }

  @Delete('pick/:attendanceId')
  @ApiOkResponse({ description: 'Remove escolha' })
  async unpick(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @Param('attendanceId', ParseUUIDPipe) attendanceId: string,
    @CurrentUser() user: User,
  ): Promise<LineupState> {
    const state = await this.lineupService.unpickPlayer(
      matchId,
      attendanceId,
      user,
    );
    this.realtime.emit(matchId, 'lineup_state', state);
    return state;
  }

  @Post('tactic')
  @ApiOkResponse({ description: 'Altera tática (legado — time home)' })
  async setTactic(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: SetTacticDto,
  ): Promise<LineupState> {
    const state = await this.lineupService.setTactic(matchId, dto.tactic, user);
    this.realtime.emit(matchId, 'lineup_state', state);
    return state;
  }
}
