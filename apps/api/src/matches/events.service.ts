import { MatchEventType, MatchStatus, TeamColor } from '@baba-tjba/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AttendanceService } from './attendance.service';
import { CreateMatchEventDto } from './dto/create-match-event.dto';
import { MatchEvent } from './entities/match-event.entity';
import { MatchPlayer } from './entities/match-player.entity';
import { MatchesService } from './matches.service';

export type PublicMatchEvent = {
  id: string;
  matchId: string;
  type: MatchEventType;
  attendanceId: string;
  playerName: string;
  relatedAttendanceId: string | null;
  relatedPlayerName: string | null;
  team: TeamColor;
  minute: number | null;
  createdAt: Date;
};

export type MatchScoreboard = {
  matchId: string;
  status: MatchStatus;
  blueTeamColor: TeamColor;
  yellowTeamColor: TeamColor;
  blueScore: number;
  yellowScore: number;
  events: PublicMatchEvent[];
};

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(MatchEvent)
    private readonly eventsRepo: Repository<MatchEvent>,
    @InjectRepository(MatchPlayer)
    private readonly playersRepo: Repository<MatchPlayer>,
    private readonly matchesService: MatchesService,
    private readonly attendanceService: AttendanceService,
  ) {}

  private async resolveName(attendanceId: string, matchId: string): Promise<string> {
    const list = await this.attendanceService.listByMatch(matchId);
    const row = list.find((a) => a.id === attendanceId);
    if (!row) return 'Desconhecido';
    return row.kind === 'GUEST'
      ? (row.guestName ?? 'Convidado')
      : (row.userName ?? 'Jogador');
  }

  private async toPublic(event: MatchEvent): Promise<PublicMatchEvent> {
    const playerName = await this.resolveName(event.attendanceId, event.matchId);
    const relatedPlayerName = event.relatedAttendanceId
      ? await this.resolveName(event.relatedAttendanceId, event.matchId)
      : null;
    return {
      id: event.id,
      matchId: event.matchId,
      type: event.type,
      attendanceId: event.attendanceId,
      playerName,
      relatedAttendanceId: event.relatedAttendanceId,
      relatedPlayerName,
      team: event.team,
      minute: event.minute,
      createdAt: event.createdAt,
    };
  }

  async list(matchId: string): Promise<PublicMatchEvent[]> {
    await this.matchesService.findById(matchId);
    const events = await this.eventsRepo.find({
      where: { matchId },
      order: { createdAt: 'ASC' },
    });
    return Promise.all(events.map((e) => this.toPublic(e)));
  }

  async scoreboard(matchId: string): Promise<MatchScoreboard> {
    const match = await this.matchesService.findById(matchId);
    const events = await this.list(matchId);
    const goals = events.filter((e) => e.type === MatchEventType.GOAL);
    const blueScore = goals.filter((g) => g.team === match.blueTeamColor).length;
    const yellowScore = goals.filter(
      (g) => g.team === match.yellowTeamColor,
    ).length;

    return {
      matchId,
      status: match.status,
      blueTeamColor: match.blueTeamColor,
      yellowTeamColor: match.yellowTeamColor,
      blueScore,
      yellowScore,
      events,
    };
  }

  async create(
    matchId: string,
    dto: CreateMatchEventDto,
    createdById: string,
  ): Promise<PublicMatchEvent> {
    const match = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(match, 'events');
    if (
      match.status !== MatchStatus.LIVE &&
      match.status !== MatchStatus.FINALIZED
    ) {
      throw new BadRequestException(
        'Eventos só podem ser lançados com partida ao vivo ou finalizada',
      );
    }

    const lineup = await this.playersRepo.findOne({
      where: { matchId, attendanceId: dto.attendanceId },
    });
    if (!lineup) {
      throw new BadRequestException('Jogador não está na escalação');
    }

    if (
      dto.type === MatchEventType.ASSIST &&
      !dto.relatedAttendanceId
    ) {
      // ASSIST as standalone is ok; usually created with GOAL
    }

    if (dto.type === MatchEventType.GOAL && dto.relatedAttendanceId) {
      const assistLineup = await this.playersRepo.findOne({
        where: { matchId, attendanceId: dto.relatedAttendanceId },
      });
      if (!assistLineup) {
        throw new BadRequestException('Assistente não está na escalação');
      }
      if (assistLineup.attendanceId === dto.attendanceId) {
        throw new BadRequestException('Assistência não pode ser do mesmo jogador');
      }
    }

    if (dto.type === MatchEventType.ASSIST) {
      throw new BadRequestException(
        'Use type GOAL com relatedAttendanceId para assistência',
      );
    }

    const event = await this.eventsRepo.save(
      this.eventsRepo.create({
        matchId,
        type: dto.type,
        attendanceId: dto.attendanceId,
        relatedAttendanceId:
          dto.type === MatchEventType.GOAL
            ? (dto.relatedAttendanceId ?? null)
            : null,
        team: lineup.team,
        minute: dto.minute ?? null,
        createdById,
      }),
    );

    // Also persist ASSIST as separate event for rankings when related
    if (dto.type === MatchEventType.GOAL && dto.relatedAttendanceId) {
      const assistLineup = await this.playersRepo.findOne({
        where: { matchId, attendanceId: dto.relatedAttendanceId },
      });
      await this.eventsRepo.save(
        this.eventsRepo.create({
          matchId,
          type: MatchEventType.ASSIST,
          attendanceId: dto.relatedAttendanceId,
          relatedAttendanceId: dto.attendanceId,
          team: assistLineup!.team,
          minute: dto.minute ?? null,
          createdById,
        }),
      );
    }

    return this.toPublic(event);
  }

  async remove(matchId: string, eventId: string): Promise<void> {
    const match = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(match, 'events');
    if (
      match.status !== MatchStatus.LIVE &&
      match.status !== MatchStatus.FINALIZED
    ) {
      throw new BadRequestException(
        'Eventos só podem ser alterados com partida ao vivo ou finalizada',
      );
    }

    const event = await this.eventsRepo.findOne({
      where: { id: eventId, matchId },
    });
    if (!event) throw new NotFoundException('Evento não encontrado');

    // If removing a GOAL, also remove linked ASSIST that points back
    if (event.type === MatchEventType.GOAL && event.relatedAttendanceId) {
      const assists = await this.eventsRepo.find({
        where: {
          matchId,
          type: MatchEventType.ASSIST,
          attendanceId: event.relatedAttendanceId,
          relatedAttendanceId: event.attendanceId,
        },
      });
      if (assists.length) {
        await this.eventsRepo.remove(assists);
      }
    }

    await this.eventsRepo.remove(event);
  }

  async finishMatch(matchId: string): Promise<MatchScoreboard> {
    await this.matchesService.finalizeMatch(matchId);
    return this.scoreboard(matchId);
  }
}
