export {
  UserRole,
  AccountStatus,
  AccountActionType,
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
  BIRTHDAY_MONTH_LABELS,
  daysInBirthdayMonth,
  isValidBirthday,
} from './birthday';

export type { Birthday } from './birthday';

export {
  birthdaySchema,
  loginSchema,
  createUserSchema,
  changePasswordSchema,
  updateOwnNameSchema,
  completeOnboardingSchema,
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
  ChangePasswordInput,
  UpdateOwnNameInput,
  CompleteOnboardingInput,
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

export {
  MATCH_STATUS_LABELS_PT,
  VOTING_STATUS_LABELS_PT,
  matchStatusLabel,
  votingStatusLabel,
} from './status-labels';

export {
  ACCOUNT_STATUS_LABELS_PT,
  ACCOUNT_ACTION_LABELS_PT,
  ACCOUNT_ACTION_HINTS_PT,
  accountStatusLabel,
  accountActionLabel,
  accountAccessMessage,
  statusFromAccountAction,
} from './account-status';

export { MATCH_EVENT_LABELS_PT, matchEventLabel } from './match-events';

export {
  DEFAULT_BANNER_MESSAGE,
  MATCH_MAPS_URL,
  MATCH_VENUE_ADDRESS,
} from './banner';

export {
  BEST_XI_SLOTS,
  BEST_XI_SLOT_LABELS,
  isBestXiSlot,
  bestXiSlotLabel,
} from './best-xi';

export type { BestXiSlot } from './best-xi';

export type { PositionFitLevel } from './position-fit';

export type LineupPhase = 'TACTICS' | 'DRAFT' | 'READY';

export const DEFAULT_TACTIC = '4-3-3' as const;
export const APP_NAME = 'Baba TJBA' as const;
