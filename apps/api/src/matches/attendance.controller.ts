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
  ) {}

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
  addMember(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @Body() dto: AddMemberAttendanceDto,
  ): Promise<PublicAttendance> {
    return this.attendanceService.addMember(matchId, dto.userId);
  }

  @Post('guests')
  @Roles(UserRole.DIRETORIA)
  @ApiCreatedResponse({ description: 'Adiciona convidado (sem login)' })
  addGuest(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @Body() dto: AddGuestAttendanceDto,
  ): Promise<PublicAttendance> {
    return this.attendanceService.addGuest(matchId, dto);
  }

  @Post('refresh-eligibility')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Recalcula elegibilidade pela mensalidade' })
  refresh(
    @Param('matchId', ParseUUIDPipe) matchId: string,
  ): Promise<PublicAttendance[]> {
    return this.attendanceService.refreshEligibility(matchId);
  }

  @Patch(':attendanceId/guest-fee')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Atualiza taxa do convidado' })
  updateGuestFee(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @Param('attendanceId', ParseUUIDPipe) attendanceId: string,
    @Body() dto: UpdateGuestFeeDto,
  ): Promise<PublicGuestFee> {
    return this.financeService.updateGuestFee(matchId, attendanceId, dto);
  }

  @Delete(':attendanceId')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Remove da presença' })
  async remove(
    @Param('matchId', ParseUUIDPipe) matchId: string,
    @Param('attendanceId', ParseUUIDPipe) attendanceId: string,
  ): Promise<{ ok: true }> {
    await this.attendanceService.remove(matchId, attendanceId);
    return { ok: true };
  }
}
