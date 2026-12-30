import { FeeStatus, UserRole } from '@baba-tjba/shared';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { User } from '../users/entities/user.entity';
import { UpdateFinanceSettingsDto } from './dto/update-finance-settings.dto';
import { UpsertFeeDto } from './dto/upsert-fee.dto';
import { FinanceService } from './finance.service';
import type {
  EligibilityResult,
  FinanceMemberDetail,
  FinanceMemberRow,
  FinanceSummary,
  PublicFee,
  PublicFinanceSettings,
  PublicGuestFee,
} from './finance.service';

@ApiTags('finance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  private competence(year?: string, month?: string) {
    const current = this.financeService.currentCompetence();
    return {
      year: year ? Number(year) : current.year,
      month: month ? Number(month) : current.month,
    };
  }

  @Get('me')
  @ApiOkResponse({ description: 'Minhas mensalidades + elegibilidade atual' })
  async mine(@CurrentUser() user: User): Promise<{
    fees: PublicFee[];
    eligibility: EligibilityResult;
  }> {
    const [fees, eligibility] = await Promise.all([
      this.financeService.listMine(user.id),
      this.financeService.getEligibility(user.id),
    ]);
    return { fees, eligibility };
  }

  @Get('settings')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Valores padrão de mensalidade e convidado' })
  settings(): Promise<PublicFinanceSettings> {
    return this.financeService.getSettings();
  }

  @Patch('settings')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Atualiza valores padrão' })
  updateSettings(
    @Body() dto: UpdateFinanceSettingsDto,
  ): Promise<PublicFinanceSettings> {
    return this.financeService.updateSettings(dto);
  }

  @Get('summary')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'month', required: false })
  @ApiOkResponse({ description: 'Totais da competência' })
  summary(
    @Query('year') year?: string,
    @Query('month') month?: string,
  ): Promise<FinanceSummary> {
    const competence = this.competence(year, month);
    return this.financeService.getSummary(competence.year, competence.month);
  }

  @Get('members')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'month', required: false })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'status', required: false, enum: FeeStatus })
  @ApiOkResponse({ description: 'Associados e sócios da competência' })
  members(
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('q') q?: string,
    @Query('status') status?: FeeStatus,
  ): Promise<FinanceMemberRow[]> {
    const competence = this.competence(year, month);
    return this.financeService.listMembers({
      year: competence.year,
      month: competence.month,
      q,
      status:
        status && Object.values(FeeStatus).includes(status) ? status : undefined,
    });
  }

  @Get('members-outside')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'month', required: false })
  @ApiQuery({ name: 'q', required: false })
  @ApiOkResponse({ description: 'Associados e sócios fora da cobrança' })
  membersOutside(
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('q') q?: string,
  ): Promise<FinanceMemberRow[]> {
    const competence = this.competence(year, month);
    return this.financeService.listOutsideBilling({
      year: competence.year,
      month: competence.month,
      q,
    });
  }

  @Get('members/:userId')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  @ApiOkResponse({ description: 'Ficha financeira do associado' })
  memberDetail(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query('year') year?: string,
  ): Promise<FinanceMemberDetail> {
    return this.financeService.getMemberDetail(
      userId,
      year ? Number(year) : undefined,
    );
  }

  @Get('guest-fees')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'month', required: false })
  @ApiOkResponse({ description: 'Taxas de convidados da competência' })
  guestFees(
    @Query('year') year?: string,
    @Query('month') month?: string,
  ): Promise<PublicGuestFee[]> {
    const competence = this.competence(year, month);
    return this.financeService.listGuestFees(competence.year, competence.month);
  }

  @Get('fees')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'month', required: false })
  @ApiOkResponse({ description: 'Mensalidades da competência' })
  listFees(
    @Query('year') year?: string,
    @Query('month') month?: string,
  ): Promise<PublicFee[]> {
    const competence = this.competence(year, month);
    return this.financeService.listByCompetence(
      competence.year,
      competence.month,
    );
  }

  @Post('fees')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Cria ou atualiza mensalidade' })
  upsert(@Body() dto: UpsertFeeDto): Promise<PublicFee> {
    return this.financeService.upsert(dto);
  }

  @Get('overdue')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'month', required: false })
  @ApiOkResponse({ description: 'Inadimplentes / pendentes da competência' })
  overdue(
    @Query('year') year?: string,
    @Query('month') month?: string,
  ): Promise<PublicFee[]> {
    return this.financeService.listOverdue(
      year ? Number(year) : undefined,
      month ? Number(month) : undefined,
    );
  }

  @Get('eligibility/:userId')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'month', required: false })
  @ApiOkResponse({ description: 'Elegibilidade para jogar' })
  eligibility(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query('year') year?: string,
    @Query('month') month?: string,
  ): Promise<EligibilityResult> {
    return this.financeService.getEligibility(
      userId,
      year ? Number(year) : undefined,
      month ? Number(month) : undefined,
    );
  }

  @Get('competence')
  @Roles(UserRole.DIRETORIA)
  competenceNow() {
    return this.financeService.currentCompetence();
  }
}
