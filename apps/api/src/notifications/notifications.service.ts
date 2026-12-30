import { AccountStatus } from '@baba-tjba/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, QueryFailedError, Repository } from 'typeorm';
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
    const activeIds = users
      .filter(
        (user) =>
          (user.accountStatus ?? AccountStatus.ACTIVE) === AccountStatus.ACTIVE,
      )
      .map((user) => user.id);
    return this.notifyUsersOnce(activeIds, input);
  }

  async notifyUsersOnce(
    userIds: string[],
    input: {
      title: string;
      body: string;
      linkPath?: string | null;
      kind?: string | null;
      dedupeKey?: string | null;
    },
  ): Promise<number> {
    const uniqueIds = [...new Set(userIds.filter(Boolean))];
    if (!uniqueIds.length) return 0;

    const users = await this.usersRepo.find({
      where: { id: In(uniqueIds), active: true },
    });
    const recipients = users.filter(
      (user) =>
        (user.accountStatus ?? AccountStatus.ACTIVE) === AccountStatus.ACTIVE,
    );
    if (!recipients.length) return 0;

    let created = 0;
    for (const user of recipients) {
      try {
        await this.notificationsRepo.save(
          this.notificationsRepo.create({
            userId: user.id,
            title: input.title,
            body: input.body,
            linkPath: input.linkPath ?? null,
            kind: input.kind ?? null,
            dedupeKey: input.dedupeKey ?? null,
            readAt: null,
          }),
        );
        created += 1;
      } catch (error) {
        if (!this.isUniqueViolation(error)) throw error;
      }
    }
    return created;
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

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error as QueryFailedError & { driverError?: { code?: string } })
        .driverError?.code === '23505'
    );
  }
}
