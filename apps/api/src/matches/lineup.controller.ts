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
import { IsEnum, IsString, IsUUID } from 'class-validator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { User } from '../users/entities/user.entity';
import { LineupService } from './lineup.service';
import type { LineupState } from './lineup.service';

class PickPlayerDto {
  @ApiProperty()
  @IsUUID()
  attendanceId!: string;

  @ApiProperty({ enum: TeamColor })
  @IsEnum(TeamColor)
  team!: TeamColor;

  @ApiProperty()
  @IsString()
  slot!: string;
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
  constructor(private readonly lineupService: LineupService) {}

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
  coinToss(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
  ): Promise<LineupState> {
    return this.lineupService.coinToss(matchId, user);
  }

  @Post('team-tactic')
  @ApiOkResponse({ description: 'Confirma tática de um time' })
  teamTactic(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: TeamTacticDto,
  ): Promise<LineupState> {
    return this.lineupService.confirmTeamTactic(
      matchId,
      dto.team,
      dto.tactic,
      user,
    );
  }

  @Post('pick')
  @ApiOkResponse({ description: 'Escolhe jogador (REST; preferir WS)' })
  pick(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: PickPlayerDto,
  ): Promise<LineupState> {
    return this.lineupService.pickPlayer(
      matchId,
      dto.attendanceId,
      dto.team,
      user,
      dto.slot,
    );
  }

  @Delete('pick/:attendanceId')
  @ApiOkResponse({ description: 'Remove escolha' })
  unpick(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @Param('attendanceId', ParseUUIDPipe) attendanceId: string,
    @CurrentUser() user: User,
  ): Promise<LineupState> {
    return this.lineupService.unpickPlayer(matchId, attendanceId, user);
  }

  @Post('tactic')
  @ApiOkResponse({ description: 'Altera tática (legado — time home)' })
  setTactic(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @CurrentUser() user: User,
    @Body() dto: SetTacticDto,
  ): Promise<LineupState> {
    return this.lineupService.setTactic(matchId, dto.tactic, user);
  }
}