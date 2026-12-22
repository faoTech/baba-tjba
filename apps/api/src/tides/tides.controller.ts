import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { TidesService } from './tides.service';

@ApiTags('tides')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tides')
export class TidesController {
  constructor(private readonly tidesService: TidesService) {}

  @Get('now')
  @ApiOkResponse({ description: 'Maré de agora em Piatã / Porto de Salvador' })
  now() {
    return this.tidesService.getNow();
  }

  @Get()
  @ApiQuery({ name: 'month', required: false, description: 'Mês 1-12' })
  @ApiOkResponse({ description: 'Tábua de marés do mês (Bahia / Salvador)' })
  month(@Query('month') month?: string) {
    return this.tidesService.getMonth(month ? Number(month) : undefined);
  }
}
