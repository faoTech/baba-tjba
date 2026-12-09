import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { Announcement } from './entities/announcement.entity';

@Injectable()
export class AnnouncementsService {
  constructor(
    @InjectRepository(Announcement)
    private readonly announcementsRepo: Repository<Announcement>,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listPublished() {
    const rows = await this.announcementsRepo.find({
      where: {},
      relations: { author: true },
      order: { publishedAt: 'DESC', createdAt: 'DESC' },
    });
    return rows
      .filter((a) => a.publishedAt != null)
      .map((a) => ({
        id: a.id,
        title: a.title,
        body: a.body,
        authorName: a.author?.name ?? '',
        publishedAt: a.publishedAt,
        createdAt: a.createdAt,
      }));
  }

  async create(dto: CreateAnnouncementDto, authorId: string) {
    const publish = dto.publish !== false;
    const row = await this.announcementsRepo.save(
      this.announcementsRepo.create({
        title: dto.title.trim(),
        body: dto.body.trim(),
        authorId,
        publishedAt: publish ? new Date() : null,
      }),
    );

    if (publish) {
      await this.notificationsService.notifyAllActive({
        title: row.title,
        body: row.body.slice(0, 200),
        linkPath: '/comunicados',
      });
    }

    return {
      id: row.id,
      title: row.title,
      body: row.body,
      publishedAt: row.publishedAt,
    };
  }

  async remove(id: string): Promise<void> {
    const row = await this.announcementsRepo.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Comunicado não encontrado');
    await this.announcementsRepo.remove(row);
  }
}
