import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { User } from '../users/entities/user.entity';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOkResponse({ description: 'Minhas notificações' })
  list(@CurrentUser() user: User) {
    return this.notificationsService.listMine(user.id);
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: User) {
    return this.notificationsService
      .unreadCount(user.id)
      .then((count) => ({ count }));
  }

  @Post('read-all')
  markAll(@CurrentUser() user: User) {
    return this.notificationsService
      .markAllRead(user.id)
      .then(() => ({ ok: true }));
  }

  @Post(':id/read')
  markRead(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notificationsService
      .markRead(user.id, id)
      .then(() => ({ ok: true }));
  }
}
