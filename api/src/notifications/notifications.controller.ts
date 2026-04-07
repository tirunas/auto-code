import { Controller, Get, Patch, Param, Query } from '@nestjs/common';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  findByProject(@Query('projectId') projectId: string) {
    return this.notificationsService.findByProject(projectId);
  }

  @Get('unread-count')
  countUnread(@Query('projectId') projectId: string) {
    return this.notificationsService.countUnread(projectId).then(count => ({ count }));
  }

  @Patch(':id/read')
  markRead(@Param('id') id: string) {
    return this.notificationsService.markRead(id);
  }

  @Patch('mark-all-read')
  markAllRead(@Query('projectId') projectId: string) {
    return this.notificationsService.markAllRead(projectId);
  }
}
