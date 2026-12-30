import { MatchStatus } from '@baba-tjba/shared';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AttendanceService } from './attendance.service';
import { CastMotmVoteDto } from './dto/cast-motm-vote.dto';
import { MatchMotmVote } from './entities/match-motm-vote.entity';
import { MatchesService } from './matches.service';

export type MotmCandidate = {
  attendanceId: string;
  playerName: string;
  kind: 'MEMBER' | 'GUEST';
  userId: string | null;
  guestId: string | null;
  votes: number;
};

export type MotmState = {
  matchId: string;
  open: boolean;
  canVote: boolean;
  myVoteAttendanceId: string | null;
  myAttendanceId: string | null;
  totalVotes: number;
  candidates: MotmCandidate[];
  winners: MotmCandidate[];
};

@Injectable()
export class MotmService {
  constructor(
    @InjectRepository(MatchMotmVote)
    private readonly votesRepo: Repository<MatchMotmVote>,
    private readonly matchesService: MatchesService,
    private readonly attendanceService: AttendanceService,
  ) {}

  async getState(matchId: string, userId: string): Promise<MotmState> {
    const match = await this.matchesService.findById(matchId);
    const open = match.status === MatchStatus.FINALIZED;
    const lineup = await this.presenceCandidates(matchId);
    const votes = await this.votesRepo.find({ where: { matchId } });
    const voteCount = new Map<string, number>();
    for (const vote of votes) {
      voteCount.set(
        vote.nomineeAttendanceId,
        (voteCount.get(vote.nomineeAttendanceId) ?? 0) + 1,
      );
    }

    const candidates = lineup
      .map((row) => ({
        attendanceId: row.attendanceId,
        playerName: row.playerName,
        kind: row.kind,
        userId: row.userId,
        guestId: row.guestId,
        votes: voteCount.get(row.attendanceId) ?? 0,
      }))
      .sort((a, b) => b.votes - a.votes || a.playerName.localeCompare(b.playerName));

    const myAttendance = lineup.find((row) => row.userId === userId) ?? null;
    const myVote =
      votes.find((vote) => vote.voterUserId === userId)?.nomineeAttendanceId ??
      null;
    const canVote = open && Boolean(myAttendance);
    const maxVotes = candidates.reduce(
      (max, row) => Math.max(max, row.votes),
      0,
    );
    const showResults =
      match.status === MatchStatus.FINALIZED ||
      match.status === MatchStatus.FINISHED;
    const winners =
      showResults && maxVotes > 0
        ? candidates.filter((row) => row.votes === maxVotes)
        : [];

    return {
      matchId,
      open,
      canVote,
      myVoteAttendanceId: myVote,
      myAttendanceId: myAttendance?.attendanceId ?? null,
      totalVotes: votes.length,
      candidates,
      winners,
    };
  }

  async castVote(
    matchId: string,
    userId: string,
    dto: CastMotmVoteDto,
  ): Promise<MotmState> {
    const match = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(match, 'motm');
    if (match.status !== MatchStatus.FINALIZED) {
      throw new BadRequestException(
        'A votação de melhor em campo abre depois que a partida for finalizada',
      );
    }

    const lineup = await this.presenceCandidates(matchId);
    const voter = lineup.find((row) => row.userId === userId);
    if (!voter) {
      throw new ForbiddenException(
        'Só quem está na lista de presença pode votar no melhor em campo',
      );
    }

    const nominee = lineup.find((row) => row.attendanceId === dto.attendanceId);
    if (!nominee) {
      throw new BadRequestException('Jogador não está na lista de presença');
    }
    if (nominee.attendanceId === voter.attendanceId) {
      throw new BadRequestException('Você não pode votar em si mesmo');
    }

    let vote = await this.votesRepo.findOne({
      where: { matchId, voterUserId: userId },
    });
    if (!vote) {
      vote = this.votesRepo.create({
        matchId,
        voterUserId: userId,
        nomineeAttendanceId: dto.attendanceId,
      });
    } else {
      vote.nomineeAttendanceId = dto.attendanceId;
    }
    await this.votesRepo.save(vote);
    return this.getState(matchId, userId);
  }

  async winnersByMatchIds(
    matchIds: string[],
  ): Promise<Map<string, MotmCandidate[]>> {
    const result = new Map<string, MotmCandidate[]>();
    if (matchIds.length === 0) return result;

    const votes = await this.votesRepo
      .createQueryBuilder('v')
      .where('v.match_id IN (:...matchIds)', { matchIds })
      .getMany();

    const votesByMatch = new Map<string, MatchMotmVote[]>();
    for (const vote of votes) {
      const list = votesByMatch.get(vote.matchId) ?? [];
      list.push(vote);
      votesByMatch.set(vote.matchId, list);
    }

    for (const matchId of matchIds) {
      const matchVotes = votesByMatch.get(matchId) ?? [];
      if (matchVotes.length === 0) {
        result.set(matchId, []);
        continue;
      }
      const counts = new Map<string, number>();
      for (const vote of matchVotes) {
        counts.set(
          vote.nomineeAttendanceId,
          (counts.get(vote.nomineeAttendanceId) ?? 0) + 1,
        );
      }
      const maxVotes = Math.max(...counts.values());
      const winnerIds = [...counts.entries()]
        .filter(([, count]) => count === maxVotes)
        .map(([attendanceId]) => attendanceId);
      const lineup = await this.presenceCandidates(matchId);
      result.set(
        matchId,
        lineup
          .filter((row) => winnerIds.includes(row.attendanceId))
          .map((row) => ({
            attendanceId: row.attendanceId,
            playerName: row.playerName,
            kind: row.kind,
            userId: row.userId,
            guestId: row.guestId,
            votes: maxVotes,
          })),
      );
    }

    return result;
  }

  private async presenceCandidates(matchId: string): Promise<
    Array<{
      attendanceId: string;
      playerName: string;
      kind: 'MEMBER' | 'GUEST';
      userId: string | null;
      guestId: string | null;
    }>
  > {
    const attendance = await this.attendanceService.listByMatch(matchId);
    return attendance.map((row) => ({
      attendanceId: row.id,
      playerName:
        row.kind === 'GUEST'
          ? (row.guestName ?? 'Convidado')
          : (row.userName ?? 'Jogador'),
      kind: row.kind,
      userId: row.userId,
      guestId: row.guestId,
    }));
  }
}
