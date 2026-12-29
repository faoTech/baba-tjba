import {
  captainSlotForTactic,
  DEFAULT_TACTIC,
  type LineupPhase,
  MatchStatus,
  normalizeTactic,
  PlayerPosition,
  positionFitLevel,
  slotsForTactic,
  slotLabel,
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
import { randomInt } from 'crypto';
import { Repository } from 'typeorm';
import { PlayerProfilesService } from '../users/player-profiles.service';
import { User } from '../users/entities/user.entity';
import { AttendanceService } from './attendance.service';
import type { PublicAttendance } from './attendance.service';
import { MatchPlayer } from './entities/match-player.entity';
import { Match } from './entities/match.entity';
import { MatchesService } from './matches.service';

export type LineupAvailablePlayer = PublicAttendance & {
  positions: PlayerPosition[];
};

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
  fitLevel: ReturnType<typeof positionFitLevel>;
};

export type OpenSlot = {
  slotId: string;
  label: string;
};

export type LineupState = {
  matchId: string;
  status: MatchStatus;
  phase: LineupPhase;
  tactic: string;
  blueTactic: string;
  yellowTactic: string;
  blueTacticConfirmed: boolean;
  yellowTacticConfirmed: boolean;
  firstPickTeam: TeamColor | null;
  coinTossDone: boolean;
  playersPerSide: number;
  blueTeamColor: TeamColor;
  yellowTeamColor: TeamColor;
  blueCaptainId: string | null;
  yellowCaptainId: string | null;
  blueCaptainName: string | null;
  yellowCaptainName: string | null;
  currentTurn: TeamColor;
  openSlots: OpenSlot[];
  available: LineupAvailablePlayer[];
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
    private readonly profilesService: PlayerProfilesService,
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

  private homeAwayColors(match: Match): { home: TeamColor; away: TeamColor } {
    return { home: match.blueTeamColor, away: match.yellowTeamColor };
  }

  private tacticForSide(match: Match, side: 'home' | 'away'): string {
    return side === 'home' ? match.blueTactic : match.yellowTactic;
  }

  private tacticConfirmed(match: Match, side: 'home' | 'away'): boolean {
    return side === 'home'
      ? Boolean(match.blueTacticConfirmedAt)
      : Boolean(match.yellowTacticConfirmedAt);
  }

  private sideForTeam(match: Match, team: TeamColor): 'home' | 'away' {
    const { home, away } = this.homeAwayColors(match);
    if (team === home) return 'home';
    if (team === away) return 'away';
    throw new BadRequestException('Time inválido para esta partida');
  }

  canPick(user: User, match: Match, team: TeamColor): boolean {
    if (user.role === UserRole.DIRETORIA) return true;
    if (user.id === match.createdById) return true;
    const { home, away } = this.homeAwayColors(match);
    if (team === home && user.id === match.blueCaptainId) return true;
    if (team === away && user.id === match.yellowCaptainId) return true;
    return false;
  }

  private computePhase(match: Match, picked: MatchPlayer[]): LineupPhase {
    if (
      !this.tacticConfirmed(match, 'home') ||
      !this.tacticConfirmed(match, 'away')
    ) {
      return 'TACTICS';
    }
    const { home, away } = this.homeAwayColors(match);
    const homePicks = picked.filter((p) => p.team === home);
    const awayPicks = picked.filter((p) => p.team === away);
    const homeNeeded = starterSlotsCount(this.tacticForSide(match, 'home'));
    const awayNeeded = starterSlotsCount(this.tacticForSide(match, 'away'));
    const homeStarters = homePicks.filter((p) => p.slot).length;
    const awayStarters = awayPicks.filter((p) => p.slot).length;
    if (homeStarters >= homeNeeded && awayStarters >= awayNeeded) {
      return 'READY';
    }
    return 'DRAFT';
  }

  private inferTurn(match: Match, picked: MatchPlayer[]): TeamColor {
    const { home, away } = this.homeAwayColors(match);
    if (picked.length === 0) {
      return match.firstPickTeam ?? home;
    }
    const last = picked[picked.length - 1];
    return last.team === home ? away : home;
  }

  private openSlotsForTeam(match: Match, team: TeamColor, picked: MatchPlayer[]) {
    const side = this.sideForTeam(match, team);
    const tactic = this.tacticForSide(match, side);
    const slots = slotsForTactic(tactic);
    const used = new Set(
      picked.filter((p) => p.team === team && p.slot).map((p) => p.slot as string),
    );
    return slots
      .filter((id) => !used.has(id))
      .map((slotId) => ({
        slotId,
        label: slotLabel(slotId, tactic),
      }));
  }

  async getState(matchId: string): Promise<LineupState> {
    const match = await this.matchesService.findById(matchId);
    const queue = await this.attendanceService.pickQueue(matchId);
    const availableOrdered = [...queue.membersEligible, ...queue.guests];

    const picked = await this.playersRepo.find({
      where: { matchId },
      order: { pickOrder: 'ASC' },
    });

    const attendanceList = await this.attendanceService.listByMatch(matchId);
    const attendanceMap = new Map(attendanceList.map((a) => [a.id, a]));

    const userIds = availableOrdered
      .map((a) => a.userId)
      .filter((id): id is string => Boolean(id));
    const positionsMap = await this.profilesService.positionsByUserIds(userIds);

    const pickedIds = new Set(picked.map((p) => p.attendanceId));
    const available: LineupAvailablePlayer[] = availableOrdered
      .filter((a) => !pickedIds.has(a.id))
      .map((a) => ({
        ...a,
        positions: a.userId ? (positionsMap.get(a.userId) ?? []) : [],
      }));

    const { home, away } = this.homeAwayColors(match);
    const blue: PublicMatchPlayer[] = [];
    const yellow: PublicMatchPlayer[] = [];

    for (const row of picked) {
      const att = attendanceMap.get(row.attendanceId);
      if (!att) continue;
      const positions = att.userId
        ? (positionsMap.get(att.userId) ?? [])
        : [];
      const pub: PublicMatchPlayer = {
        ...this.toPublicPlayer(row, att),
        fitLevel: row.slot
          ? positionFitLevel(row.slot, positions)
          : 'unknown',
      };
      if (row.team === home) blue.push(pub);
      else if (row.team === away) yellow.push(pub);
      else if (row.team === TeamColor.BLUE || row.team === TeamColor.BAHIA) {
        blue.push(pub);
      } else {
        yellow.push(pub);
      }
    }

    const currentTurn = this.inferTurn(match, picked);
    const phase = this.computePhase(match, picked);
    const openSlots =
      phase === 'DRAFT' ? this.openSlotsForTeam(match, currentTurn, picked) : [];

    return {
      matchId,
      status: match.status,
      phase,
      tactic: match.tactic,
      blueTactic: match.blueTactic,
      yellowTactic: match.yellowTactic,
      blueTacticConfirmed: this.tacticConfirmed(match, 'home'),
      yellowTacticConfirmed: this.tacticConfirmed(match, 'away'),
      firstPickTeam: match.firstPickTeam,
      coinTossDone: Boolean(match.firstPickTeam && match.coinTossAt),
      playersPerSide: match.playersPerSide,
      blueTeamColor: match.blueTeamColor,
      yellowTeamColor: match.yellowTeamColor,
      blueCaptainId: match.blueCaptainId,
      yellowCaptainId: match.yellowCaptainId,
      blueCaptainName: match.blueCaptain?.name ?? null,
      yellowCaptainName: match.yellowCaptain?.name ?? null,
      currentTurn,
      openSlots,
      available,
      blue,
      yellow,
      slots: [...slotsForTactic(match.tactic)],
    };
  }

  private toPublicPlayer(
    row: MatchPlayer,
    attendance: PublicAttendance,
  ): Omit<PublicMatchPlayer, 'fitLevel'> {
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

  async validateStartPicking(matchId: string): Promise<Match> {
    const match = await this.matchesService.findById(matchId);
    if (match.status !== MatchStatus.ATTENDANCE) {
      throw new BadRequestException(
        'Partida precisa estar em ATTENDANCE para iniciar o bate',
      );
    }
    if (!match.blueCaptainId || !match.yellowCaptainId) {
      throw new BadRequestException('Defina os dois capitães antes do bate');
    }
    if (!match.firstPickTeam) {
      throw new BadRequestException('Realize o sorteio da moeda antes do bate');
    }
    const attendance = await this.attendanceService.listByMatch(matchId);
    const memberIds = new Set(
      attendance.filter((a) => a.kind === 'MEMBER').map((a) => a.userId),
    );
    if (!memberIds.has(match.blueCaptainId) || !memberIds.has(match.yellowCaptainId)) {
      throw new BadRequestException('Capitães precisam estar na lista de presença');
    }
    return match;
  }

  async prepareStartPicking(matchId: string): Promise<Match> {
    const match = await this.validateStartPicking(matchId);
    match.status = MatchStatus.PICKING;
    match.blueTacticConfirmedAt = null;
    match.yellowTacticConfirmedAt = null;
    match.blueTactic = match.blueTactic || DEFAULT_TACTIC;
    match.yellowTactic = match.yellowTactic || DEFAULT_TACTIC;
    return this.matchesRepo.save(match);
  }

  async coinToss(matchId: string, user: User): Promise<LineupState> {
    if (user.role !== UserRole.DIRETORIA) {
      throw new ForbiddenException('Apenas diretoria pode sortear a moeda');
    }
    const match = await this.matchesService.findById(matchId);
    if (match.status !== MatchStatus.ATTENDANCE) {
      throw new BadRequestException(
        'Moeda só pode ser sorteada com presença aberta',
      );
    }
    if (!match.blueCaptainId || !match.yellowCaptainId) {
      throw new BadRequestException('Defina os capitães antes da moeda');
    }
    if (match.firstPickTeam) {
      throw new BadRequestException('Moeda já foi sorteada nesta partida');
    }
    const { home, away } = this.homeAwayColors(match);
    const winner = randomInt(2) === 0 ? home : away;
    match.coinTossWinnerTeam = winner;
    match.firstPickTeam = winner;
    match.coinTossAt = new Date();
    await this.matchesRepo.save(match);
    return this.getState(matchId);
  }

  private async attendanceIdForCaptain(
    matchId: string,
    captainUserId: string,
  ): Promise<string> {
    const attendance = await this.attendanceService.listByMatch(matchId);
    const row = attendance.find(
      (a) => a.kind === 'MEMBER' && a.userId === captainUserId,
    );
    if (!row) {
      throw new BadRequestException('Capitão precisa estar na lista de presença');
    }
    return row.id;
  }

  private async placeCaptainOnField(
    matchId: string,
    match: Match,
    team: TeamColor,
    tactic: string,
    picked: MatchPlayer[],
  ): Promise<void> {
    const { home, away } = this.homeAwayColors(match);
    const captainUserId =
      team === home ? match.blueCaptainId : match.yellowCaptainId;
    if (!captainUserId) {
      throw new BadRequestException('Capitão do time não definido');
    }
    const attendanceId = await this.attendanceIdForCaptain(
      matchId,
      captainUserId,
    );
    if (picked.some((p) => p.attendanceId === attendanceId)) {
      return;
    }
    const slot = captainSlotForTactic(tactic);
    if (picked.some((p) => p.team === team && p.slot === slot)) {
      throw new BadRequestException('Posição do capitão já está ocupada');
    }
    const pickOrder = picked.length + 1;
    await this.playersRepo.save(
      this.playersRepo.create({
        matchId,
        attendanceId,
        team,
        isStarter: true,
        slot,
        pickOrder,
      }),
    );
  }

  async confirmTeamTactic(
    matchId: string,
    team: TeamColor,
    tactic: string,
    user: User,
  ): Promise<LineupState> {
    const match = await this.matchesService.findById(matchId);
    if (match.status !== MatchStatus.PICKING) {
      throw new BadRequestException(
        'A tática só pode ser definida durante o bate de times',
      );
    }
    if (!this.canPick(user, match, team)) {
      throw new ForbiddenException('Sem permissão para definir tática deste time');
    }
    const teamPicks = await this.playersRepo.count({
      where: { matchId, team },
    });
    if (teamPicks > 0) {
      throw new BadRequestException(
        'Não é possível alterar tática após escolhas de jogadores deste time',
      );
    }
    const side = this.sideForTeam(match, team);
    const value = normalizeTactic(tactic?.trim() || DEFAULT_TACTIC);
    if (side === 'home') {
      if (match.blueTacticConfirmedAt) {
        throw new BadRequestException('Tática do time já foi confirmada');
      }
      match.blueTactic = value;
      match.blueTacticConfirmedAt = new Date();
    } else {
      if (match.yellowTacticConfirmedAt) {
        throw new BadRequestException('Tática do time já foi confirmada');
      }
      match.yellowTactic = value;
      match.yellowTacticConfirmedAt = new Date();
    }
    await this.matchesRepo.save(match);

    const picked = await this.playersRepo.find({
      where: { matchId },
      order: { pickOrder: 'ASC' },
    });
    await this.placeCaptainOnField(matchId, match, team, value, picked);

    return this.getState(matchId);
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

    const pickedRows = await this.playersRepo.find({ where: { matchId } });
    const phase = this.computePhase(match, pickedRows);
    if (phase === 'TACTICS') {
      throw new BadRequestException('Confirme as táticas dos dois times primeiro');
    }

    const currentTurn = this.inferTurn(match, pickedRows);
    if (team !== currentTurn) {
      throw new BadRequestException('Não é a vez deste time');
    }

    if (slot == null || slot === '') {
      throw new BadRequestException('Selecione uma posição no campo');
    }

    const side = this.sideForTeam(match, team);
    const tactic = this.tacticForSide(match, side);
    const validSlots = slotsForTactic(tactic);
    if (!validSlots.includes(slot)) {
      throw new BadRequestException('Posição inválida para a tática do time');
    }
    const captainSlot = captainSlotForTactic(tactic);
    if (slot === captainSlot) {
      throw new BadRequestException(
        'A posição do capitão é preenchida automaticamente na confirmação da tática',
      );
    }

    const attendanceList = await this.attendanceService.listByMatch(matchId);
    const attendance = attendanceList.find((a) => a.id === attendanceId);
    if (!attendance) {
      throw new NotFoundException('Presença não encontrada');
    }
    if (attendance.kind === 'MEMBER' && !attendance.eligible) {
      throw new BadRequestException('Jogador não elegível (mensalidade)');
    }
    const captainUserId =
      team === home ? match.blueCaptainId : match.yellowCaptainId;
    if (attendance.userId && attendance.userId === captainUserId) {
      throw new BadRequestException('O capitão já está escalado na formação');
    }

    const existing = await this.playersRepo.findOne({
      where: { matchId, attendanceId },
    });
    if (existing) {
      throw new BadRequestException('Jogador já foi escolhido');
    }

    const isAdmin =
      user.role === UserRole.DIRETORIA || user.id === match.createdById;
    const queue = await this.attendanceService.pickQueue(matchId);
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
    if (teamPlayers.some((p) => p.slot === slot)) {
      throw new BadRequestException(`Posição ${slot} já ocupada`);
    }

    const pickOrder = pickedRows.length + 1;
    await this.playersRepo.save(
      this.playersRepo.create({
        matchId,
        attendanceId,
        team,
        isStarter: true,
        slot,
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

    const side = this.sideForTeam(match, row.team);
    const tactic = this.tacticForSide(match, side);
    const captainSlot = captainSlotForTactic(tactic);
    if (row.slot === captainSlot && user.role !== UserRole.DIRETORIA) {
      throw new ForbiddenException(
        'Não é possível remover o capitão da formação',
      );
    }

    await this.playersRepo.remove(row);
    return this.getState(matchId);
  }

  /** @deprecated use confirmTeamTactic */
  async setTactic(
    matchId: string,
    tactic: string,
    user: User,
  ): Promise<LineupState> {
    const match = await this.matchesService.findById(matchId);
    const { home } = this.homeAwayColors(match);
    return this.confirmTeamTactic(matchId, home, tactic, user);
  }
}