import { UserRole } from '@baba-tjba/shared';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { UpsertFeeDto } from './dto/upsert-fee.dto';
import { FinanceService } from './finance.service';
import type { EligibilityResult, PublicFee } from './finance.service';

@ApiTags('finance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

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

  @Get('fees')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'month', required: false })
  @ApiOkResponse({ description: 'Mensalidades da competência' })
  listFees(
    @Query('year') year?: string,
    @Query('month') month?: string,
  ): Promise<PublicFee[]> {
    const competence = this.financeService.currentCompetence();
    return this.financeService.listByCompetence(
      year ? Number(year) : competence.year,
      month ? Number(month) : competence.month,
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
  competence() {
    return this.financeService.currentCompetence();
  }
}
