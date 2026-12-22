export {
  UserRole,
  HeartTeam,
  MatchType,
  MatchStatus,
  TeamColor,
  FeeStatus,
  GuestFeeStatus,
  MatchEventType,
  PlayerPosition,
  AwardCategory,
  VotingStatus,
  AwardSource,
} from './enums';

export {
  normalizeBrPhone,
  isValidBrPhone,
  digitsOnly,
  formatBrPhoneMask,
} from './phone';

export {
  loginSchema,
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
  updatePlayerProfileSchema,
  upsertMembershipFeeSchema,
  updateFinanceSettingsSchema,
  updateGuestFeeSchema,
} from './schemas';

export type {
  LoginInput,
  CreateUserInput,
  ResetPasswordInput,
  UpdateUserInput,
  UpdatePlayerProfileInput,
  UpsertMembershipFeeInput,
  UpdateFinanceSettingsInput,
  UpdateGuestFeeInput,
} from './schemas';

export {
  TACTIC_433_SLOTS,
  PITCH_433_LAYOUT,
  AVAILABLE_TACTICS,
  slotsForTactic,
  starterSlotsCount,
  pitchLayoutForTactic,
  slotLabel,
  captainSlotForTactic,
  normalizeTactic,
} from './tactics';

export type { TacticSlot433, PitchSlot, AvailableTactic } from './tactics';

export {
  slotToPlayerPositions,
  positionFitLevel,
  POSITION_LABELS_PT,
} from './position-fit';

export type { PositionFitLevel } from './position-fit';

export type LineupPhase = 'TACTICS' | 'DRAFT' | 'READY';

export const DEFAULT_TACTIC = '4-3-3' as const;
export const APP_NAME = 'Baba TJBA' as const;
