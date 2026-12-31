import {
  captainSlotForTactic,
  DEFAULT_TACTIC,
  type LineupPhase,
  MatchStatus,
  MatchType,
  normalizeTactic,
  PlayerPosition,
  positionFitLevel,
  slotToPlayerPositions,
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
import { NotificationsService } from '../notifications/notifications.service';
import { PlayerProfilesService } from '../users/player-profiles.service';
import { User } from '../users/entities/user.entity';
import { assertBaviTeam, requiredHeartTeam } from './bavi-rules';
import { AttendanceService } from './attendance.service';
import type { PublicAttendance } from './attendance.service';
import { MatchPlayer } from './entities/match-player.entity';
import { Match } from './entities/match.entity';
import { MatchesService } from './matches.service';

export type LineupAvailablePlayer = PublicAttendance & {
  positions: PlayerPosition[];
  displayName: string;
  shirtNumber: number | null;
  canPick: boolean;
  /** No BaVi, único lado em que o jogador pode entrar. */
  allowedTeam?: TeamColor;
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
  shirtNumber: number | null;
  kind: 'MEMBER' | 'GUEST';
  userId: string | null;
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
  blueLineupConfirmed: boolean;
  yellowLineupConfirmed: boolean;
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
  isBavi: boolean;
  blueCaptainMovable: boolean;
  yellowCaptainMovable: boolean;
  blueCaptainPositions: PlayerPosition[];
  yellowCaptainPositions: PlayerPosition[];
  openSlots: OpenSlot[];
  blueOpenSlots: OpenSlot[];
  yellowOpenSlots: OpenSlot[];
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
    private readonly notificationsService: NotificationsService,
  ) {}

  private displayName(
    attendance: {
      kind: string;
      userName: string | null;
      guestName: string | null;
    },
    nickname?: string | null,
  ): string {
    if (attendance.kind === 'GUEST') {
      return attendance.guestName ?? 'Convidado';
    }
    const preferred = nickname?.trim();
    return preferred || attendance.userName || 'Jogador';
  }

  private shirtForMatch(
    isBavi: boolean,
    profile?: {
      shirtNumber: number | null;
      baviShirtNumber: number | null;
    } | null,
  ): number | null {
    if (!profile) return null;
    if (isBavi) return profile.baviShirtNumber ?? profile.shirtNumber ?? null;
    return profile.shirtNumber ?? null;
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

  private lineupConfirmed(match: Match, side: 'home' | 'away'): boolean {
    return side === 'home'
      ? Boolean(match.blueLineupConfirmedAt)
      : Boolean(match.yellowLineupConfirmedAt);
  }

  private teamName(team: TeamColor): string {
    if (team === TeamColor.BAHIA) return 'Bahia';
    if (team === TeamColor.VITORIA) return 'Vitória';
    if (team === TeamColor.YELLOW) return 'Time Amarelo';
    return 'Time Azul';
  }

  private assertLineupEditable(
    match: Match,
    team: TeamColor,
    user: User,
  ): void {
    if (match.status !== MatchStatus.PICKING) return;
    const side = this.sideForTeam(match, team);
    if (!this.lineupConfirmed(match, side)) return;
    throw new BadRequestException(
      user.role === UserRole.DIRETORIA
        ? 'Reabra a lista deste time antes de alterar'
        : 'A lista deste time já foi confirmada',
    );
  }

  private teamStartersReady(
    match: Match,
    team: TeamColor,
    picked: MatchPlayer[],
  ): boolean {
    const needed = starterSlotsCount(
      this.tacticForSide(match, this.sideForTeam(match, team)),
    );
    return picked.filter((p) => p.team === team && p.slot).length >= needed;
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

  private allowedTeam(match: Match, a: PublicAttendance): TeamColor | null {
    if (!a.heartTeam) return null;
    const { home, away } = this.homeAwayColors(match);
    return (
      [home, away].find((t) => requiredHeartTeam(match, t) === a.heartTeam) ??
      null
    );
  }

  /**
   * Quem pode ser escolhido agora: titulares de linha só entre os 20
   * primeiros da chegada (goleiros fora dessa conta) e, depois, reservas.
   * Null quando não há limite.
   */
  private async pickableIds(
    match: Match,
    picked: MatchPlayer[],
  ): Promise<Set<string> | null> {
    const phase = this.computePhase(match, picked);
    if (phase !== 'DRAFT' && phase !== 'READY') {
      return null;
    }
    const queue = await this.attendanceService.pickQueue(match.id);
    const pickedIds = new Set(picked.map((p) => p.attendanceId));
    const field = [...queue.membersEligible, ...queue.guests].filter(
      (a) => !pickedIds.has(a.id),
    );
    if (match.type === MatchType.BAVI || phase === 'READY') {
      return new Set(field.map((a) => a.id));
    }
    return new Set(
      field
        .filter((a) => a.arrivalOrder != null && a.arrivalOrder <= 20)
        .map((a) => a.id),
    );
  }

  /** Passa a vez se o time não tem vaga ou jogador que possa escolher. */
  private async resolveTurn(match: Match, picked: MatchPlayer[]) {
    const turn = this.inferTurn(match, picked);
    const phase = this.computePhase(match, picked);
    if (phase !== 'DRAFT' && phase !== 'READY') return turn;
    const { home, away } = this.homeAwayColors(match);
    const queue = await this.attendanceService.pickQueue(match.id);
    const pickedIds = new Set(picked.map((p) => p.attendanceId));
    const bench = phase === 'READY';
    const isBavi = match.type === MatchType.BAVI;
    const pickable = await this.pickableIds(match, picked);
    const canMove = (team: TeamColor) => {
      const gkOpen =
        bench ||
        this.openSlotsForTeam(match, team, picked).some(
          (slot) => slot.slotId === 'GK',
        );
      const fieldAvailable = [...queue.membersEligible, ...queue.guests].some(
        (a) =>
          !pickedIds.has(a.id) &&
          (!isBavi || this.allowedTeam(match, a) === team) &&
          (!pickable || pickable.has(a.id)),
      );
      const gkAvailable =
        gkOpen &&
        queue.goalkeepers.some((a) => a.eligible && !pickedIds.has(a.id));
      return (
        (bench || this.openSlotsForTeam(match, team, picked).length > 0) &&
        (fieldAvailable || gkAvailable)
      );
    };
    const other = turn === home ? away : home;
    return !canMove(turn) && canMove(other) ? other : turn;
  }

  private async assertCaptains(match: Match) {
    const manager = this.matchesRepo.manager;
    for (const captainId of [match.blueCaptainId, match.yellowCaptainId]) {
      if (!captainId) continue;
      const captain = await manager.findOne(User, { where: { id: captainId } });
      if (captain?.role === UserRole.GOLEIRO) {
        throw new BadRequestException('Goleiro não pode ser capitão');
      }
    }
    await assertBaviTeam(
      manager,
      match,
      match.blueTeamColor,
      match.blueCaptainId,
      'capitão',
    );
    await assertBaviTeam(
      manager,
      match,
      match.yellowTeamColor,
      match.yellowCaptainId,
      'capitão',
    );
  }

  private openSlotsForTeam(
    match: Match,
    team: TeamColor,
    picked: MatchPlayer[],
  ) {
    const side = this.sideForTeam(match, team);
    const tactic = this.tacticForSide(match, side);
    const slots = slotsForTactic(tactic);
    const used = new Set(
      picked
        .filter((p) => p.team === team && p.slot)
        .map((p) => p.slot as string),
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
    const availableOrdered = [
      ...queue.membersEligible,
      ...queue.guests,
      ...queue.goalkeepers.filter((a) => a.eligible),
    ];

    const picked = await this.playersRepo.find({
      where: { matchId },
      order: { pickOrder: 'ASC' },
    });

    const attendanceList = await this.attendanceService.listByMatch(matchId);
    const attendanceMap = new Map(attendanceList.map((a) => [a.id, a]));

    const userIds = [
      ...availableOrdered.map((a) => a.userId),
      match.blueCaptainId,
      match.yellowCaptainId,
      ...attendanceList.map((a) => a.userId),
    ].filter((id): id is string => Boolean(id));
    const profilesMap =
      await this.profilesService.lineupProfilesByUserIds(userIds);

    const pickedIds = new Set(picked.map((p) => p.attendanceId));
    const isBavi = match.type === MatchType.BAVI;
    const pickable = await this.pickableIds(match, picked);
    const available: LineupAvailablePlayer[] = availableOrdered
      .filter((a) => !pickedIds.has(a.id))
      .filter(
        (a) =>
          !isBavi ||
          a.userRole === UserRole.GOLEIRO ||
          this.allowedTeam(match, a),
      )
      .map((a) => {
        const profile = a.userId ? profilesMap.get(a.userId) : undefined;
        const canPick =
          a.userRole === UserRole.GOLEIRO || !pickable || pickable.has(a.id);
        return {
          ...a,
          positions: profile?.positions ?? [],
          displayName: this.displayName(a, profile?.nickname),
          shirtNumber: this.shirtForMatch(isBavi, profile),
          canPick,
          ...(isBavi && a.userRole !== UserRole.GOLEIRO
            ? { allowedTeam: this.allowedTeam(match, a)! }
            : {}),
        };
      });

    const { home, away } = this.homeAwayColors(match);
    const blue: PublicMatchPlayer[] = [];
    const yellow: PublicMatchPlayer[] = [];

    for (const row of picked) {
      const att = attendanceMap.get(row.attendanceId);
      if (!att) continue;
      const profile = att.userId ? profilesMap.get(att.userId) : undefined;
      const positions = profile?.positions ?? [];
      const pub: PublicMatchPlayer = {
        ...this.toPublicPlayer(row, att, isBavi, profile),
        fitLevel: row.slot ? positionFitLevel(row.slot, positions) : 'unknown',
      };
      if (row.team === home) blue.push(pub);
      else if (row.team === away) yellow.push(pub);
      else if (row.team === TeamColor.BLUE || row.team === TeamColor.BAHIA) {
        blue.push(pub);
      } else {
        yellow.push(pub);
      }
    }

    const currentTurn = await this.resolveTurn(match, picked);
    const phase = this.computePhase(match, picked);
    const blueOpenSlots = this.tacticConfirmed(match, 'home')
      ? this.openSlotsForTeam(match, home, picked)
      : [];
    const yellowOpenSlots = this.tacticConfirmed(match, 'away')
      ? this.openSlotsForTeam(match, away, picked)
      : [];
    const openSlots =
      match.type === MatchType.BAVI
        ? currentTurn === home
          ? blueOpenSlots
          : yellowOpenSlots
        : phase === 'DRAFT'
          ? this.openSlotsForTeam(match, currentTurn, picked)
          : [];

    return {
      matchId,
      status: match.status,
      phase,
      tactic: match.tactic,
      blueTactic: match.blueTactic,
      yellowTactic: match.yellowTactic,
      blueTacticConfirmed: this.tacticConfirmed(match, 'home'),
      yellowTacticConfirmed: this.tacticConfirmed(match, 'away'),
      blueLineupConfirmed: this.lineupConfirmed(match, 'home'),
      yellowLineupConfirmed: this.lineupConfirmed(match, 'away'),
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
      isBavi,
      blueCaptainMovable: this.captainCanMove(
        match,
        home,
        picked,
        attendanceList,
      ),
      yellowCaptainMovable: this.captainCanMove(
        match,
        away,
        picked,
        attendanceList,
      ),
      blueCaptainPositions: match.blueCaptainId
        ? (profilesMap.get(match.blueCaptainId)?.positions ?? [])
        : [],
      yellowCaptainPositions: match.yellowCaptainId
        ? (profilesMap.get(match.yellowCaptainId)?.positions ?? [])
        : [],
      openSlots,
      blueOpenSlots,
      yellowOpenSlots,
      available,
      blue,
      yellow,
      slots: [...slotsForTactic(match.tactic)],
    };
  }

  private toPublicPlayer(
    row: MatchPlayer,
    attendance: PublicAttendance,
    isBavi: boolean,
    profile?: {
      nickname: string | null;
      shirtNumber: number | null;
      baviShirtNumber: number | null;
    },
  ): Omit<PublicMatchPlayer, 'fitLevel'> {
    return {
      id: row.id,
      matchId: row.matchId,
      attendanceId: row.attendanceId,
      team: row.team,
      isStarter: row.isStarter,
      slot: row.slot,
      pickOrder: row.pickOrder,
      displayName: this.displayName(attendance, profile?.nickname),
      shirtNumber: this.shirtForMatch(isBavi, profile),
      kind: attendance.kind,
      userId: attendance.userId,
    };
  }

  private captainCanMove(
    match: Match,
    team: TeamColor,
    picked: MatchPlayer[],
    attendance: PublicAttendance[],
  ): boolean {
    if (match.status !== MatchStatus.PICKING) return false;
    if (!this.tacticConfirmed(match, this.sideForTeam(match, team)))
      return false;
    const teamPicks = picked.filter((p) => p.team === team);
    if (teamPicks.length !== 1) return false;
    const captainId =
      team === this.homeAwayColors(match).home
        ? match.blueCaptainId
        : match.yellowCaptainId;
    const row = attendance.find((a) => a.id === teamPicks[0].attendanceId);
    return Boolean(captainId && row?.userId === captainId);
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
    if (match.type !== MatchType.BAVI && !match.firstPickTeam) {
      throw new BadRequestException('Realize o sorteio da moeda antes do bate');
    }
    const attendance = await this.attendanceService.listByMatch(matchId);
    const memberIds = new Set(
      attendance.filter((a) => a.kind === 'MEMBER').map((a) => a.userId),
    );
    if (
      !memberIds.has(match.blueCaptainId) ||
      !memberIds.has(match.yellowCaptainId)
    ) {
      throw new BadRequestException(
        'Capitães precisam estar na lista de presença',
      );
    }
    await this.assertCaptains(match);
    return match;
  }

  async prepareStartPicking(matchId: string): Promise<Match> {
    const current = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(current, 'lineup');
    const match = await this.validateStartPicking(matchId);
    match.status = MatchStatus.PICKING;
    match.blueTacticConfirmedAt = null;
    match.yellowTacticConfirmedAt = null;
    match.blueLineupConfirmedAt = null;
    match.yellowLineupConfirmedAt = null;
    match.blueTactic = match.blueTactic || DEFAULT_TACTIC;
    match.yellowTactic = match.yellowTactic || DEFAULT_TACTIC;
    return this.matchesRepo.save(match);
  }

  async coinToss(matchId: string, user: User): Promise<LineupState> {
    if (user.role !== UserRole.DIRETORIA) {
      throw new ForbiddenException('Apenas diretoria pode sortear a moeda');
    }
    const match = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(match, 'lineup');
    if (match.type === MatchType.BAVI) {
      throw new BadRequestException('O BaVi não usa sorteio de moeda');
    }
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
    await this.assertCaptains(match);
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
      throw new BadRequestException(
        'Capitão precisa estar na lista de presença',
      );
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
    const { home } = this.homeAwayColors(match);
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
    const positions =
      (await this.profilesService.positionsByUserIds([captainUserId])).get(
        captainUserId,
      ) ?? [];
    const slot = this.bestSlotFor(tactic, positions, picked, team);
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
    this.matchesService.assertWritable(match, 'lineup');
    if (match.status !== MatchStatus.PICKING) {
      throw new BadRequestException(
        'A tática só pode ser definida durante o bate de times',
      );
    }
    if (!this.canPick(user, match, team)) {
      throw new ForbiddenException(
        'Sem permissão para definir tática deste time',
      );
    }
    this.assertLineupEditable(match, team, user);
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
    await assertBaviTeam(
      this.matchesRepo.manager,
      match,
      team,
      side === 'home' ? match.blueCaptainId : match.yellowCaptainId,
      'capitão',
    );
    await this.matchesRepo.save(match);

    const picked = await this.playersRepo.find({
      where: { matchId },
      order: { pickOrder: 'ASC' },
    });
    await this.placeCaptainOnField(matchId, match, team, value, picked);

    return this.getState(matchId);
  }

  async previewTeamTactic(
    matchId: string,
    team: TeamColor,
    tactic: string,
    user: User,
  ): Promise<LineupState> {
    const match = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(match, 'lineup');
    if (match.status !== MatchStatus.PICKING) {
      throw new BadRequestException(
        'A tática só pode ser definida durante o bate de times',
      );
    }
    if (!this.canPick(user, match, team)) {
      throw new ForbiddenException(
        'Sem permissão para definir tática deste time',
      );
    }
    this.assertLineupEditable(match, team, user);
    const side = this.sideForTeam(match, team);
    if (this.tacticConfirmed(match, side)) {
      throw new BadRequestException('Tática do time já foi confirmada');
    }
    const value = normalizeTactic(tactic?.trim() || DEFAULT_TACTIC);
    if (side === 'home') match.blueTactic = value;
    else match.yellowTactic = value;
    await this.matchesRepo.save(match);
    return this.getState(matchId);
  }

  async ensurePicking(matchId: string): Promise<Match> {
    const match = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(match, 'lineup');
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
    this.assertLineupEditable(match, team, user);

    const { home, away } = this.homeAwayColors(match);
    if (team !== home && team !== away) {
      throw new BadRequestException('Time inválido para esta partida');
    }

    const pickedRows = await this.playersRepo.find({
      where: { matchId },
      order: { pickOrder: 'ASC' },
    });
    const phase = this.computePhase(match, pickedRows);
    if (phase === 'TACTICS') {
      throw new BadRequestException(
        'Confirme as táticas dos dois times primeiro',
      );
    }

    const isBavi = match.type === MatchType.BAVI;
    if (!isBavi) {
      const currentTurn = await this.resolveTurn(match, pickedRows);
      if (team !== currentTurn) {
        throw new BadRequestException('Não é a vez deste time');
      }
    } else if (!this.tacticConfirmed(match, this.sideForTeam(match, team))) {
      throw new BadRequestException('Confirme a tática deste time primeiro');
    }

    const bench = isBavi
      ? this.teamStartersReady(match, team, pickedRows)
      : phase === 'READY';
    if (bench) {
      slot = null;
    } else if (slot == null || slot === '') {
      throw new BadRequestException('Selecione uma posição no campo');
    }

    const side = this.sideForTeam(match, team);
    const tactic = this.tacticForSide(match, side);
    const validSlots = slotsForTactic(tactic);
    if (!bench && !validSlots.includes(slot!)) {
      throw new BadRequestException('Posição inválida para a tática do time');
    }
    if (!bench && pickedRows.some((p) => p.team === team && p.slot === slot)) {
      throw new BadRequestException(`Posição ${slot} já ocupada`);
    }

    const attendanceList = await this.attendanceService.listByMatch(matchId);
    const attendance = attendanceList.find((a) => a.id === attendanceId);
    if (!attendance) {
      throw new NotFoundException('Presença não encontrada');
    }
    if (attendance.userRole !== UserRole.GOLEIRO) {
      await assertBaviTeam(
        this.matchesRepo.manager,
        match,
        team,
        attendance.userId,
      );
    }
    if (attendance.userRole === UserRole.GOLEIRO && !bench && slot !== 'GK') {
      throw new BadRequestException('Goleiro só pode ser escalado no gol');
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

    const pickable = await this.pickableIds(match, pickedRows);
    if (
      attendance.userRole !== UserRole.GOLEIRO &&
      pickable &&
      !pickable.has(attendanceId)
    ) {
      throw new BadRequestException(
        bench
          ? 'Jogador não está disponível para o banco'
          : 'Na escolha dos titulares entram só os 20 primeiros da lista de chegada',
      );
    }
    if (
      !isBavi &&
      !pickable &&
      attendance.kind === 'GUEST' &&
      phase === 'DRAFT'
    ) {
      const queue = await this.attendanceService.pickQueue(matchId);
      const pickedSet = new Set(pickedRows.map((p) => p.attendanceId));
      const membersLeft = queue.membersEligible.filter(
        (a) => !pickedSet.has(a.id),
      );
      if (membersLeft.length > 0) {
        throw new BadRequestException(
          'Ainda há associados elegíveis — convidados depois',
        );
      }
    }

    const pickOrder = pickedRows.length + 1;
    await this.playersRepo.save(
      this.playersRepo.create({
        matchId,
        attendanceId,
        team,
        isStarter: !bench,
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
    this.assertLineupEditable(match, row.team, user);

    const { home } = this.homeAwayColors(match);
    const captainId =
      row.team === home ? match.blueCaptainId : match.yellowCaptainId;
    const attendance = (await this.attendanceService.listByMatch(matchId)).find(
      (a) => a.id === attendanceId,
    );
    if (
      attendance?.userId &&
      attendance.userId === captainId &&
      user.role !== UserRole.DIRETORIA
    ) {
      throw new ForbiddenException(
        'Não é possível remover o capitão da formação',
      );
    }

    await this.playersRepo.remove(row);
    return this.getState(matchId);
  }

  /** Vaga livre com melhor encaixe; em empate, a posição central da meia. */
  private bestSlotFor(
    tactic: string,
    positions: PlayerPosition[],
    picked: MatchPlayer[],
    team: TeamColor,
  ): string {
    const used = new Set(
      picked
        .filter((p) => p.team === team && p.slot)
        .map((p) => p.slot as string),
    );
    const free = slotsForTactic(tactic).filter((id) => !used.has(id));
    const rank = { ideal: 0, ok: 1, unknown: 2, mismatch: 3 } as const;
    const fallback = captainSlotForTactic(tactic);
    return (
      free
        .map((slot, index) => {
          const preferred = slotToPlayerPositions(slot);
          const primaryFirst =
            positions[0] && preferred[0] === positions[0] ? 0 : 1;
          return {
            slot,
            score:
              rank[positionFitLevel(slot, positions)] * 1000 +
              primaryFirst * 100 +
              (slot === fallback ? 0 : index + 1),
          };
        })
        .sort((a, b) => a.score - b.score)[0]?.slot ?? fallback
    );
  }

  async moveCaptain(
    matchId: string,
    team: TeamColor,
    slot: string,
    user: User,
  ): Promise<LineupState> {
    const match = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(match, 'lineup');
    if (match.status !== MatchStatus.PICKING) {
      throw new BadRequestException(
        'A posição do capitão só pode mudar durante o bate',
      );
    }
    if (!this.canPick(user, match, team)) {
      throw new ForbiddenException(
        'Sem permissão para mover o capitão deste time',
      );
    }
    this.assertLineupEditable(match, team, user);
    const picked = await this.playersRepo.find({
      where: { matchId },
      order: { pickOrder: 'ASC' },
    });
    const attendance = await this.attendanceService.listByMatch(matchId);
    if (!this.captainCanMove(match, team, picked, attendance)) {
      throw new BadRequestException(
        'O capitão só pode mudar de posição antes da primeira escolha do time',
      );
    }
    const tactic = this.tacticForSide(match, this.sideForTeam(match, team));
    if (!slotsForTactic(tactic).includes(slot)) {
      throw new BadRequestException('Posição inválida para a tática do time');
    }
    if (picked.some((p) => p.team === team && p.slot === slot)) {
      throw new BadRequestException(`Posição ${slot} já ocupada`);
    }
    const captainId =
      team === this.homeAwayColors(match).home
        ? match.blueCaptainId
        : match.yellowCaptainId;
    const captainAttendance = attendance.find(
      (a) => a.kind === 'MEMBER' && a.userId === captainId,
    );
    const row = picked.find((p) => p.attendanceId === captainAttendance?.id);
    if (!row) throw new NotFoundException('Capitão não está na formação');
    row.slot = slot;
    await this.playersRepo.save(row);
    return this.getState(matchId);
  }

  async moveSlot(
    matchId: string,
    team: TeamColor,
    fromSlot: string,
    toSlot: string,
    user: User,
  ): Promise<LineupState> {
    const match = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(match, 'lineup');
    if (match.status !== MatchStatus.PICKING) {
      throw new BadRequestException(
        'A posição só pode mudar durante o bate de times',
      );
    }
    if (!this.canPick(user, match, team)) {
      throw new ForbiddenException(
        'Sem permissão para trocar posições deste time',
      );
    }
    this.assertLineupEditable(match, team, user);
    const { home, away } = this.homeAwayColors(match);
    if (team !== home && team !== away) {
      throw new BadRequestException('Time inválido para esta partida');
    }
    if (fromSlot === toSlot) {
      return this.getState(matchId);
    }

    const tactic = this.tacticForSide(match, this.sideForTeam(match, team));
    const validSlots = slotsForTactic(tactic);
    if (!validSlots.includes(fromSlot) || !validSlots.includes(toSlot)) {
      throw new BadRequestException('Posição inválida para a tática do time');
    }

    const picked = await this.playersRepo.find({ where: { matchId } });
    const moving = picked.find((p) => p.team === team && p.slot === fromSlot);
    if (!moving) {
      throw new BadRequestException('Não há jogador nessa posição');
    }
    const target = picked.find((p) => p.team === team && p.slot === toSlot);
    const attendanceList = await this.attendanceService.listByMatch(matchId);
    const roleOf = (attendanceId: string) =>
      attendanceList.find((row) => row.id === attendanceId)?.userRole;
    if (roleOf(moving.attendanceId) === UserRole.GOLEIRO && toSlot !== 'GK') {
      throw new BadRequestException('Goleiro só pode ser escalado no gol');
    }
    if (
      target &&
      roleOf(target.attendanceId) === UserRole.GOLEIRO &&
      fromSlot !== 'GK'
    ) {
      throw new BadRequestException('Goleiro só pode ser escalado no gol');
    }
    if (target) {
      moving.slot = toSlot;
      target.slot = fromSlot;
      await this.playersRepo.save([moving, target]);
    } else {
      moving.slot = toSlot;
      await this.playersRepo.save(moving);
    }
    return this.getState(matchId);
  }

  async assertStartersReady(matchId: string): Promise<void> {
    const match = await this.matchesService.findById(matchId);
    const picked = await this.playersRepo.find({ where: { matchId } });
    if (this.computePhase(match, picked) !== 'READY') {
      throw new BadRequestException(
        'A partida só pode começar com todos os titulares escalados',
      );
    }
    if (!match.blueLineupConfirmedAt || !match.yellowLineupConfirmedAt) {
      throw new BadRequestException(
        'Os dois times precisam confirmar a escalação antes do jogo',
      );
    }
  }

  private remainingForTeam(
    state: LineupState,
    team: TeamColor,
  ): LineupAvailablePlayer[] {
    if (!state.isBavi) return state.available;
    return state.available.filter(
      (row) => row.userRole === UserRole.GOLEIRO || row.allowedTeam === team,
    );
  }

  async confirmTeamLineup(
    matchId: string,
    team: TeamColor,
    user: User,
  ): Promise<LineupState> {
    const match = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(match, 'lineup');
    if (match.status !== MatchStatus.PICKING) {
      throw new BadRequestException(
        'A escalação só pode ser confirmada durante a montagem dos times',
      );
    }
    if (!this.canPick(user, match, team)) {
      throw new ForbiddenException(
        'Sem permissão para confirmar a escalação deste time',
      );
    }
    const picked = await this.playersRepo.find({ where: { matchId } });
    if (!this.tacticConfirmed(match, this.sideForTeam(match, team))) {
      throw new BadRequestException('Confirme a tática deste time primeiro');
    }
    if (!this.teamStartersReady(match, team, picked)) {
      throw new BadRequestException(
        'Complete os titulares deste time antes de confirmar',
      );
    }
    const snapshot = await this.getState(matchId);
    if (this.remainingForTeam(snapshot, team).length > 0) {
      throw new BadRequestException(
        'Escale todos os jogadores da presença deste time antes de confirmar',
      );
    }
    const side = this.sideForTeam(match, team);
    if (this.lineupConfirmed(match, side)) {
      return this.getState(matchId);
    }
    if (side === 'home') match.blueLineupConfirmedAt = new Date();
    else match.yellowLineupConfirmedAt = new Date();
    await this.matchesRepo.save(match);
    await this.notifyTeamLineup(match, team, picked);
    return this.getState(matchId);
  }

  async reopenTeamLineup(
    matchId: string,
    team: TeamColor,
    user: User,
  ): Promise<LineupState> {
    if (user.role !== UserRole.DIRETORIA) {
      throw new ForbiddenException(
        'Apenas a diretoria pode reabrir a escalação',
      );
    }
    const match = await this.matchesService.findById(matchId);
    this.matchesService.assertWritable(match, 'lineup');
    if (match.status !== MatchStatus.PICKING) {
      throw new BadRequestException(
        'A escalação só pode ser reaberta antes do jogo',
      );
    }
    const side = this.sideForTeam(match, team);
    if (side === 'home') match.blueLineupConfirmedAt = null;
    else match.yellowLineupConfirmedAt = null;
    await this.matchesRepo.save(match);
    return this.getState(matchId);
  }

  async notifyConfirmedLineup(matchId: string): Promise<void> {
    const match = await this.matchesService.findById(matchId);
    if (match.type === MatchType.BAVI) return;
    const picked = await this.playersRepo.find({ where: { matchId } });
    const { home, away } = this.homeAwayColors(match);
    await this.notifyTeamLineup(match, home, picked);
    await this.notifyTeamLineup(match, away, picked);
  }

  private async notifyTeamLineup(
    match: Match,
    team: TeamColor,
    picked: MatchPlayer[],
  ): Promise<void> {
    const attendance = await this.attendanceService.listByMatch(match.id);
    const byId = new Map(attendance.map((row) => [row.id, row]));
    const tactic = this.tacticForSide(match, this.sideForTeam(match, team));
    for (const row of picked.filter((player) => player.team === team)) {
      const att = byId.get(row.attendanceId);
      if (!att?.userId) continue;
      const isBavi = match.type === MatchType.BAVI;
      const starter = Boolean(row.slot);
      const body = isBavi
        ? starter
          ? `Você foi escalado como titular para a posição ${slotLabel(row.slot!, tactic)}`
          : `Você foi escalado para o ${this.teamName(team)}`
        : `Você foi escalado para o ${this.teamName(team)}`;
      await this.notificationsService.notifyUsersOnce([att.userId], {
        title: 'Você foi escalado',
        body,
        linkPath: `/partidas/${match.id}/escalacao`,
        kind: 'LINEUP_CONFIRMED',
        dedupeKey: `lineup:${match.id}:${att.userId}`,
      });
    }
  }

  /** Chegada com a partida em andamento: entra como reserva, alternando os lados. */
  async assignLateArrival(
    matchId: string,
    attendanceId: string,
  ): Promise<void> {
    const match = await this.matchesService.findById(matchId);
    if (match.status !== MatchStatus.LIVE) return;
    const attendance = (await this.attendanceService.listByMatch(matchId)).find(
      (a) => a.id === attendanceId,
    );
    if (!attendance) return;
    if (attendance.kind === 'MEMBER' && !attendance.eligible) return;
    const existing = await this.playersRepo.findOne({
      where: { matchId, attendanceId },
    });
    if (existing) return;

    const picked = await this.playersRepo.find({
      where: { matchId },
      order: { pickOrder: 'ASC' },
    });
    const { home, away } = this.homeAwayColors(match);
    let team = this.inferTurn(match, picked);
    if (
      match.type === MatchType.BAVI &&
      attendance.userRole !== UserRole.GOLEIRO
    ) {
      const allowed = this.allowedTeam(match, attendance);
      if (!allowed) return;
      team = allowed;
    }
    await this.playersRepo.save(
      this.playersRepo.create({
        matchId,
        attendanceId,
        team: team === home || team === away ? team : home,
        isStarter: false,
        slot: null,
        pickOrder: picked.length + 1,
      }),
    );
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
