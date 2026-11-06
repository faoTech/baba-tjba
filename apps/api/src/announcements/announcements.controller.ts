import { UserRole } from '@baba-tjba/shared';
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
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { User } from '../users/entities/user.entity';
import { AnnouncementsService } from './announcements.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';

@ApiTags('announcements')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  @Get()
  @ApiOkResponse({ description: 'Comunicados publicados' })
  list() {
    return this.announcementsService.listPublished();
  }

  @Post()
  @Roles(UserRole.DIRETORIA)
  @ApiCreatedResponse({ description: 'Comunicado criado' })
  create(@CurrentUser() user: User, @Body() dto: CreateAnnouncementDto) {
    return this.announcementsService.create(dto, user.id);
  }

  @Delete(':id')
  @Roles(UserRole.DIRETORIA)
  @ApiOkResponse({ description: 'Comunicado removido' })
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.announcementsService.remove(id);
    return { ok: true };
  }
}
