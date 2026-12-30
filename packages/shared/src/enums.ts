export enum UserRole {
  DIRETORIA = 'DIRETORIA',
  ASSOCIADO = 'ASSOCIADO',
  SOCIO_TORCEDOR = 'SOCIO_TORCEDOR',
  GOLEIRO = 'GOLEIRO',
}

export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  BANNED = 'BANNED',
  CANCELLED = 'CANCELLED',
  MEMBERSHIP_FROZEN = 'MEMBERSHIP_FROZEN',
}

export enum AccountActionType {
  BAN = 'BAN',
  CANCEL = 'CANCEL',
  FREEZE_MEMBERSHIP = 'FREEZE_MEMBERSHIP',
  REACTIVATE = 'REACTIVATE',
}

export enum HeartTeam {
  BAHIA = 'BAHIA',
  VITORIA = 'VITORIA',
}

export enum MatchType {
  REGULAR = 'REGULAR',
  BAVI = 'BAVI',
}

export enum MatchStatus {
  DRAFT = 'DRAFT',
  ATTENDANCE = 'ATTENDANCE',
  PICKING = 'PICKING',
  LIVE = 'LIVE',
  FINALIZED = 'FINALIZED',
  FINISHED = 'FINISHED',
  CANCELLED = 'CANCELLED',
}

export enum TeamColor {
  BLUE = 'BLUE',
  YELLOW = 'YELLOW',
  BAHIA = 'BAHIA',
  VITORIA = 'VITORIA',
}

export enum FeeStatus {
  PAID = 'PAID',
  PENDING = 'PENDING',
  OVERDUE = 'OVERDUE',
}

export enum GuestFeeStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  EXEMPT = 'EXEMPT',
}

export enum MatchEventType {
  GOAL = 'GOAL',
  ASSIST = 'ASSIST',
  YELLOW_CARD = 'YELLOW_CARD',
  RED_CARD = 'RED_CARD',
  BLUE_CARD = 'BLUE_CARD',
}

export enum PlayerPosition {
  GK = 'GK',
  CB = 'CB',
  LB = 'LB',
  RB = 'RB',
  CDM = 'CDM',
  CM = 'CM',
  CAM = 'CAM',
  LW = 'LW',
  RW = 'RW',
  ST = 'ST',
}

export enum AwardCategory {
  BEST_PLAYER = 'BEST_PLAYER',
  BEST_CAPTAIN = 'BEST_CAPTAIN',
  BEST_XI = 'BEST_XI',
  TOP_SCORER = 'TOP_SCORER',
  TOP_ASSIST = 'TOP_ASSIST',
  FAIR_PLAY = 'FAIR_PLAY',
}

export enum VotingStatus {
  DRAFT = 'DRAFT',
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
}

export enum AwardSource {
  VOTE = 'VOTE',
  STATS = 'STATS',
}
