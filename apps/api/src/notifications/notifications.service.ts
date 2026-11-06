import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { Notification } from './entities/notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepo: Repository<Notification>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  async notifyAllActive(input: {
    title: string;
    body: string;
    linkPath?: string | null;
  }): Promise<number> {
    const users = await this.usersRepo.find({ where: { active: true } });
    if (!users.length) return 0;

    const rows = users.map((u) =>
      this.notificationsRepo.create({
        userId: u.id,
        title: input.title,
        body: input.body,
        linkPath: input.linkPath ?? null,
        readAt: null,
      }),
    );
    await this.notificationsRepo.save(rows);
    return rows.length;
  }

  async listMine(userId: string) {
    const items = await this.notificationsRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return items.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      linkPath: n.linkPath,
      readAt: n.readAt,
      createdAt: n.createdAt,
    }));
  }

  async unreadCount(userId: string): Promise<number> {
    return this.notificationsRepo.count({
      where: { userId, readAt: IsNull() },
    });
  }

  async markRead(userId: string, id: string): Promise<void> {
    const n = await this.notificationsRepo.findOne({ where: { id, userId } });
    if (!n) throw new NotFoundException('Notificação não encontrada');
    n.readAt = new Date();
    await this.notificationsRepo.save(n);
  }

  async markAllRead(userId: string): Promise<void> {
    await this.notificationsRepo.update(
      { userId, readAt: IsNull() },
      { readAt: new Date() },
    );
  }
}
