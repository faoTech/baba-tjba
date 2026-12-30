import { MatchStatus } from '@baba-tjba/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AttendanceService } from './attendance.service';
import { UpsertRatingDto } from './dto/upsert-rating.dto';
import { MatchPlayer } from './entities/match-player.entity';
import { PlayerRating } from './entities/player-rating.entity';
import { MatchesService } from './matches.service';

export type PublicRating = {
  id: string;
  matchId: string;
  attendanceId: string;
  playerName: string;
  rating: number;
  kind: 'MEMBER' | 'GUEST';
  userId: string | null;
};

@Injectable()
export class RatingsService {
  constructor(
    @InjectRepository(PlayerRating)
    private readonly ratingsRepo: Repository<PlayerRating>,
    @InjectRepository(MatchPlayer)
    private readonly playersRepo: Repository<MatchPlayer>,
    private readonly matchesService: MatchesService,
    private readonly attendanceService: AttendanceService,
  ) {}

  async list(matchId: string): Promise<PublicRating[]> {
    await this.matchesService.findById(matchId);
    const ratings = await this.ratingsRepo.find({ where: { matchId } });
    const attendance = await this.attendanceService.listByMatch(matchId);
    const map = new Map(attendance.map((a) => [a.id, a]));

    return ratings.map((r) => {
      const att = map.get(r.attendanceId);
      return {
        id: r.id,
        matchId: r.matchId,
        attendanceId: r.attendanceId,
        playerName:
          att?.kind === 'GUEST'
            ? (att.guestName ?? 'Convidado')
            : (att?.userName ?? 'Jogador'),
        rating: Number(r.rating),
        kind: att?.kind ?? 'MEMBER',
        userId: att?.userId ?? null,
      };
    });
  }

  async upsert(
    matchId: string,
    dto: UpsertRatingDto,
    ratedById: string,
  ): Promise<PublicRating> {
    const match = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(match, 'ratings');
    if (
      match.status !== MatchStatus.LIVE &&
      match.status !== MatchStatus.FINALIZED
    ) {
      throw new BadRequestException(
        'Notas só após a partida estar ao vivo ou finalizada',
      );
    }

    const inLineup = await this.playersRepo.findOne({
      where: { matchId, attendanceId: dto.attendanceId },
    });
    if (!inLineup) {
      throw new BadRequestException('Jogador não está na escalação');
    }

    let row = await this.ratingsRepo.findOne({
      where: { matchId, attendanceId: dto.attendanceId },
    });
    if (!row) {
      row = this.ratingsRepo.create({
        matchId,
        attendanceId: dto.attendanceId,
        rating: dto.rating.toFixed(1),
        ratedById,
      });
    } else {
      row.rating = dto.rating.toFixed(1);
      row.ratedById = ratedById;
    }
    await this.ratingsRepo.save(row);

    const list = await this.list(matchId);
    const found = list.find((r) => r.attendanceId === dto.attendanceId);
    if (!found) throw new NotFoundException('Nota não encontrada após salvar');
    return found;
  }
}
