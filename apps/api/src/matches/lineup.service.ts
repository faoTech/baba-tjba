import {
  MatchStatus,
  slotsForTactic,
  starterSlotsCount,
  TeamColor,
  UserRole,
} from '@baba-tjba/shared';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { AttendanceService } from './attendance.service';
import type { PublicAttendance } from './attendance.service';
import { MatchPlayer } from './entities/match-player.entity';
import { Match } from './entities/match.entity';
import { MatchesService } from './matches.service';

export type PublicMatchPlayer = {
  id: string;
  matchId: string;
  attendanceId: string;
  team: TeamColor;
  isStarter: boolean;
  slot: string | null;
  pickOrder: number;
  displayName: string;
  kind: 'MEMBER' | 'GUEST';
};

export type LineupState = {
  matchId: string;
  status: MatchStatus;
  tactic: string;
  playersPerSide: number;
  blueTeamColor: TeamColor;
  yellowTeamColor: TeamColor;
  blueCaptainId: string | null;
  yellowCaptainId: string | null;
  currentTurn: TeamColor;
  available: PublicAttendance[];
  blue: PublicMatchPlayer[];
  yellow: PublicMatchPlayer[];
  slots: string[];
};

@Injectable()
export class LineupService {
  constructor(
    @InjectRepository(MatchPlayer)
    private readonly playersRepo: Repository<MatchPlayer>,
    @InjectRepository(Match)
    private readonly matchesRepo: Repository<Match>,
    private readonly matchesService: MatchesService,
    private readonly attendanceService: AttendanceService,
  ) {}

  private displayName(attendance: {
    kind: string;
    userName: string | null;
    guestName: string | null;
  }): string {
    return attendance.kind === 'GUEST'
      ? (attendance.guestName ?? 'Convidado')
      : (attendance.userName ?? 'Jogador');
  }

  private toPublicPlayer(
    row: MatchPlayer,
    attendance: PublicAttendance,
  ): PublicMatchPlayer {
    return {
      id: row.id,
      matchId: row.matchId,
      attendanceId: row.attendanceId,
      team: row.team,
      isStarter: row.isStarter,
      slot: row.slot,
      pickOrder: row.pickOrder,
      displayName: this.displayName(attendance),
      kind: attendance.kind,
    };
  }

  private homeAwayColors(match: Match): {
    home: TeamColor;
    away: TeamColor;
  } {
    return {
      home: match.blueTeamColor,
      away: match.yellowTeamColor,
    };
  }

  canPick(user: User, match: Match, team: TeamColor): boolean {
    if (user.role === UserRole.DIRETORIA) return true;
    if (user.id === match.createdById) return true;
    const { home, away } = this.homeAwayColors(match);
    if (team === home && user.id === match.blueCaptainId) return true;
    if (team === away && user.id === match.yellowCaptainId) return true;
    return false;
  }

  async getState(matchId: string): Promise<LineupState> {
    const match = await this.matchesService.findById(matchId);
    const queue = await this.attendanceService.pickQueue(matchId);
    const availableOrdered = [
      ...queue.membersEligible,
      ...queue.guests,
    ];

    const picked = await this.playersRepo.find({
      where: { matchId },
      order: { pickOrder: 'ASC' },
    });

    const attendanceList = await this.attendanceService.listByMatch(matchId);
    const attendanceMap = new Map(attendanceList.map((a) => [a.id, a]));

    const pickedIds = new Set(picked.map((p) => p.attendanceId));
    const available = availableOrdered.filter((a) => !pickedIds.has(a.id));

    const { home, away } = this.homeAwayColors(match);
    const blue: PublicMatchPlayer[] = [];
    const yellow: PublicMatchPlayer[] = [];

    for (const row of picked) {
      const att = attendanceMap.get(row.attendanceId);
      if (!att) continue;
      const pub = this.toPublicPlayer(row, att);
      if (row.team === home) blue.push(pub);
      else if (row.team === away) yellow.push(pub);
      else if (row.team === TeamColor.BLUE || row.team === TeamColor.BAHIA) {
        blue.push(pub);
      } else {
        yellow.push(pub);
      }
    }

    const currentTurn = this.inferTurn(match, picked);

    return {
      matchId,
      status: match.status,
      tactic: match.tactic,
      playersPerSide: match.playersPerSide,
      blueTeamColor: match.blueTeamColor,
      yellowTeamColor: match.yellowTeamColor,
      blueCaptainId: match.blueCaptainId,
      yellowCaptainId: match.yellowCaptainId,
      currentTurn,
      available,
      blue,
      yellow,
      slots: [...slotsForTactic(match.tactic)],
    };
  }

  private inferTurn(match: Match, picked: MatchPlayer[]): TeamColor {
    const { home, away } = this.homeAwayColors(match);
    if (picked.length === 0) return home;
    const last = picked[picked.length - 1];
    return last.team === home ? away : home;
  }

  private nextSlot(
    match: Match,
    teamPlayers: MatchPlayer[],
  ): { slot: string | null; isStarter: boolean } {
    const slots = slotsForTactic(match.tactic);
    const maxStarters = Math.min(
      match.playersPerSide + 1, // outfield + GK
      starterSlotsCount(match.tactic),
    );
    const used = new Set(
      teamPlayers.filter((p) => p.slot).map((p) => p.slot as string),
    );
    const starters = teamPlayers.filter((p) => p.isStarter).length;

    if (starters < maxStarters) {
      for (const slot of slots) {
        if (!used.has(slot)) {
          return { slot, isStarter: true };
        }
      }
    }
    return { slot: null, isStarter: false };
  }

  async ensurePicking(matchId: string): Promise<Match> {
    const match = await this.matchesService.findById(matchId);
    if (
      match.status !== MatchStatus.PICKING &&
      match.status !== MatchStatus.ATTENDANCE
    ) {
      throw new BadRequestException(
        'Partida precisa estar em ATTENDANCE ou PICKING para escalar',
      );
    }
    if (match.status === MatchStatus.ATTENDANCE) {
      match.status = MatchStatus.PICKING;
      await this.matchesRepo.save(match);
    }
    return match;
  }

  async pickPlayer(
    matchId: string,
    attendanceId: string,
    team: TeamColor,
    user: User,
    slot?: string | null,
  ): Promise<LineupState> {
    const match = await this.ensurePicking(matchId);

    if (!this.canPick(user, match, team)) {
      throw new ForbiddenException('Você não pode escolher para este time');
    }

    const { home, away } = this.homeAwayColors(match);
    if (team !== home && team !== away) {
      throw new BadRequestException('Time inválido para esta partida');
    }

    // Non-diretoria captains must respect turn
    const isAdmin =
      user.role === UserRole.DIRETORIA || user.id === match.createdById;
    if (!isAdmin) {
      const state = await this.getState(matchId);
      if (state.currentTurn !== team) {
        throw new BadRequestException('Não é a vez deste time');
      }
    }

    const attendanceList = await this.attendanceService.listByMatch(matchId);
    const attendance = attendanceList.find((a) => a.id === attendanceId);
    if (!attendance) {
      throw new NotFoundException('Presença não encontrada');
    }
    if (attendance.kind === 'MEMBER' && !attendance.eligible) {
      throw new BadRequestException('Jogador não elegível (mensalidade)');
    }

    const existing = await this.playersRepo.findOne({
      where: { matchId, attendanceId },
    });
    if (existing) {
      throw new BadRequestException('Jogador já foi escolhido');
    }

    // Prefer members before guests still available
    const queue = await this.attendanceService.pickQueue(matchId);
    const pickedRows = await this.playersRepo.find({ where: { matchId } });
    const pickedSet = new Set(pickedRows.map((p) => p.attendanceId));
    const membersLeft = queue.membersEligible.filter(
      (a) => !pickedSet.has(a.id),
    );
    if (
      attendance.kind === 'GUEST' &&
      membersLeft.length > 0 &&
      !isAdmin
    ) {
      throw new BadRequestException(
        'Ainda há associados elegíveis — convidados depois',
      );
    }

    const teamPlayers = pickedRows.filter((p) => p.team === team);
    const auto = this.nextSlot(match, teamPlayers);
    const finalSlot =
      slot === undefined ? auto.slot : slot === '' ? null : slot;
    const isStarter =
      finalSlot != null
        ? true
        : slot === undefined
          ? auto.isStarter
          : false;

    if (finalSlot) {
      const slotTaken = teamPlayers.some((p) => p.slot === finalSlot);
      if (slotTaken) {
        throw new BadRequestException(`Slot ${finalSlot} já ocupado`);
      }
    }

    const pickOrder = pickedRows.length + 1;
    await this.playersRepo.save(
      this.playersRepo.create({
        matchId,
        attendanceId,
        team,
        isStarter: finalSlot ? true : isStarter,
        slot: finalSlot,
        pickOrder,
      }),
    );

    return this.getState(matchId);
  }

  async unpickPlayer(
    matchId: string,
    attendanceId: string,
    user: User,
  ): Promise<LineupState> {
    const match = await this.ensurePicking(matchId);
    const row = await this.playersRepo.findOne({
      where: { matchId, attendanceId },
    });
    if (!row) throw new NotFoundException('Jogador não está escalado');

    if (!this.canPick(user, match, row.team)) {
      throw new ForbiddenException('Sem permissão para desfazer esta escolha');
    }

    await this.playersRepo.remove(row);
    return this.getState(matchId);
  }

  async setTactic(
    matchId: string,
    tactic: string,
    user: User,
  ): Promise<LineupState> {
    const match = await this.ensurePicking(matchId);
    if (
      user.role !== UserRole.DIRETORIA &&
      user.id !== match.createdById &&
      user.id !== match.blueCaptainId &&
      user.id !== match.yellowCaptainId
    ) {
      throw new ForbiddenException('Sem permissão para alterar tática');
    }

    match.tactic = tactic || '4-3-3';
    await this.matchesRepo.save(match);

    // Clear slots so they can be reassigned; keep team assignments
    const players = await this.playersRepo.find({ where: { matchId } });
    for (const p of players) {
      p.slot = null;
      p.isStarter = false;
    }
    await this.playersRepo.save(players);

    // Re-assign slots in pick order per team
    const byTeam = new Map<TeamColor, MatchPlayer[]>();
    for (const p of players.sort((a, b) => a.pickOrder - b.pickOrder)) {
      const list = byTeam.get(p.team) ?? [];
      list.push(p);
      byTeam.set(p.team, list);
    }
    for (const [, list] of byTeam) {
      for (const p of list) {
        const assigned = this.nextSlot(
          match,
          list.filter((x) => x.id !== p.id && x.slot),
        );
        // recompute against already updated siblings
      }
      const refreshed: MatchPlayer[] = [];
      for (const p of list) {
        const auto = this.nextSlot(match, refreshed);
        p.slot = auto.slot;
        p.isStarter = auto.isStarter;
        refreshed.push(p);
      }
      await this.playersRepo.save(refreshed);
    }

    return this.getState(matchId);
  }
}
