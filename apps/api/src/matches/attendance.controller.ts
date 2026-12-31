import { UserRole } from '@baba-tjba/shared';
import {
  Body,
  Controller,
  Delete,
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
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AttendanceService } from './attendance.service';
import type { PublicAttendance } from './attendance.service';
import { LineupService } from './lineup.service';
import { MatchRealtimeService } from './match-realtime.service';
import { UpdateGuestFeeDto } from '../finance/dto/update-guest-fee.dto';
import { FinanceService } from '../finance/finance.service';
import type { PublicGuestFee } from '../finance/finance.service';
import { AddGuestAttendanceDto } from './dto/add-guest-attendance.dto';
import { AddMemberAttendanceDto } from './dto/add-member-attendance.dto';

@ApiTags('attendance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('matches/:matchId/attendance')
export class AttendanceController {
  constructor(
    private readonly attendanceService: AttendanceService,
    private readonly financeService: FinanceService,
    private readonly lineupService: LineupService,
    private readonly realtime: MatchRealtimeService,
  ) {}

  private async broadcastAttendance(matchId: string): Promise<void> {
    this.realtime.emit(
      matchId,
      'attendance_updated',
      await this.attendanceService.listByMatch(matchId),
    );
    this.realtime.emit(
      matchId,
      'lineup_state',
      await this.lineupService.getState(matchId),
    );
  }

  @Get()
  @ApiOkResponse({ description: 'Lista de presença por ordem de chegada' })
  list(
    @Param('matchId', ParseUUIDPipe) matchId: string,
  ): Promise<PublicAttendance[]> {
    return this.attendanceService.listByMatch(matchId);
  }

  @Get('pick-queue')
  @ApiOkResponse({
    description: 'Fila de escolha: elegíveis → convidados',
  })
  pickQueue(@Param('matchId', ParseUUIDPipe) matchId: string) {
    return this.attendanceService.pickQueue(matchId);
  }

  @Post('members')
  @Roles(UserRole.DIRETORIA)
  @ApiCreatedResponse({ description: 'Adiciona associado/goleiro na presença' })
  async addMember(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @Body() dto: AddMemberAttendanceDto,
  ): Promise<PublicAttendance> {
    const row = await this.attendanceService.addMember(matchId, dto.userId);
    await this.lineupService.assignLateArrival(matchId, row.id);
    await this.broadcastAttendance(matchId);
    return row;
  }

  @Post('guests')
  @Roles(UserRole.DIRETORIA)
  @ApiCreatedResponse({ description: 'Adiciona convidado (sem login)' })
  async addGuest(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @Body() dto: AddGuestAttendanceDto,
  ): Promise<PublicAttendance> {
    const row = await this.attendanceService.addGuest(matchId, dto);
    await this.lineupService.assignLateArrival(matchId, row.id);
    await this.broadcastAttendance(matchId);
    return row;
  }

  @Post('refresh-eligibility')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Recalcula elegibilidade pela mensalidade' })
  async refresh(
    @Param('matchId', ParseUUIDPipe) matchId: string,
  ): Promise<PublicAttendance[]> {
    const rows = await this.attendanceService.refreshEligibility(matchId);
    await this.broadcastAttendance(matchId);
    return rows;
  }

  @Patch(':attendanceId/guest-fee')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Atualiza taxa do convidado' })
  async updateGuestFee(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @Param('attendanceId', ParseUUIDPipe) attendanceId: string,
    @Body() dto: UpdateGuestFeeDto,
  ): Promise<PublicGuestFee> {
    const fee = await this.financeService.updateGuestFee(
      matchId,
      attendanceId,
      dto,
    );
    await this.broadcastAttendance(matchId);
    return fee;
  }

  @Delete(':attendanceId')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Remove da presença' })
  async remove(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @Param('attendanceId', ParseUUIDPipe) attendanceId: string,
  ): Promise<{ ok: true }> {
    await this.attendanceService.remove(matchId, attendanceId);
    await this.broadcastAttendance(matchId);
    return { ok: true };
  }
}
