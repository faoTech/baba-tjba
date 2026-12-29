import { UserRole } from '@baba-tjba/shared';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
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
import { AwardsService } from './awards.service';
import { CastVoteDto } from './dto/cast-vote.dto';

@ApiTags('awards')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('awards')
export class AwardsController {
  constructor(private readonly awardsService: AwardsService) {}

  private year(query?: string): number {
    if (!query) return new Date().getFullYear();
    const year = Number(query);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new BadRequestException('Ano inválido');
    }
    return year;
  }

  @Get('history')
  @ApiOkResponse({ description: 'Histórico de edições publicadas' })
  history() {
    return this.awardsService.history();
  }

  @Get()
  @ApiQuery({ name: 'year', required: false })
  @ApiOkResponse({ description: 'Sessão de votação e prêmios' })
  session(@Query('year') year?: string) {
    return this.awardsService.getSession(this.year(year));
  }

  @Get('my-votes')
  @ApiQuery({ name: 'year', required: false })
  myVotes(@CurrentUser() user: User, @Query('year') year?: string) {
    return this.awardsService.myVotes(this.year(year), user.id);
  }

  @Post('open')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  open(@Query('year') year?: string) {
    return this.awardsService.openVoting(this.year(year));
  }

  @Post('close')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  close(@Query('year') year?: string) {
    return this.awardsService.closeVoting(this.year(year));
  }

  @Post('vote')
  @ApiQuery({ name: 'year', required: false })
  vote(
    @CurrentUser() user: User,
    @Body() dto: CastVoteDto,
    @Query('year') year?: string,
  ) {
    return this.awardsService.castVote(this.year(year), user.id, dto);
  }

  @Post('publish')
  @Roles(UserRole.DIRETORIA)
  @ApiQuery({ name: 'year', required: false })
  publish(@Query('year') year?: string) {
    return this.awardsService.publish(this.year(year));
  }
}
