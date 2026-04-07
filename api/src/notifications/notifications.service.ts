import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from './notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly repo: Repository<Notification>,
  ) {}

  create(dto: { projectId: string; ticketId?: string; message: string }): Promise<Notification> {
    const notification = this.repo.create(dto);
    return this.repo.save(notification);
  }

  findByProject(projectId: string): Promise<Notification[]> {
    return this.repo.find({ where: { projectId }, order: { createdAt: 'DESC' } });
  }

  countUnread(projectId: string): Promise<number> {
    return this.repo.count({ where: { projectId, read: false } });
  }

  async markRead(id: string): Promise<Notification | null> {
    await this.repo.update(id, { read: true });
    return this.repo.findOne({ where: { id } });
  }

  async markAllRead(projectId: string): Promise<void> {
    await this.repo.update({ projectId, read: false }, { read: true });
  }
}
