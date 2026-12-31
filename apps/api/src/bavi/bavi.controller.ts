import { UserRole } from '@baba-tjba/shared';
import {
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
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { BaviService } from './bavi.service';

@ApiTags('bavi')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('bavi')
export class BaviController {
  constructor(private readonly baviService: BaviService) {}

  @Get('standings')
  @ApiQuery({ name: 'year', required: false })
  @ApiOkResponse({ description: 'Time grande / edições BaVi do ano' })
  standings(@Query('year') year?: string) {
    return this.baviService.standings(this.parseYear(year));
  }

  @Get('stats')
  @ApiQuery({ name: 'year', required: false })
  @ApiOkResponse({ description: 'Estatísticas dos BaVis finalizados do ano' })
  stats(@Query('year') year?: string) {
    return this.baviService.stats(this.parseYear(year));
  }

  private parseYear(year?: string): number | 'all' | undefined {
    if (!year) return undefined;
    if (year === 'all') return 'all';
    const parsed = Number(year);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  @Post('sync/:matchId')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Sincroniza placar BaVi a partir da partida' })
  sync(@Param('matchId', ParseUUIDPipe) matchId: string) {
    return this.baviService.syncFromMatch(matchId);
  }
}
