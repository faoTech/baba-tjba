export {
  UserRole,
  HeartTeam,
  MatchType,
  MatchStatus,
  TeamColor,
  FeeStatus,
  MatchEventType,
  PlayerPosition,
  AwardCategory,
  VotingStatus,
  AwardSource,
} from './enums';

export { normalizeBrPhone, isValidBrPhone, digitsOnly } from './phone';

export {
  loginSchema,
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
  updatePlayerProfileSchema,
  upsertMembershipFeeSchema,
} from './schemas';

export type {
  LoginInput,
  CreateUserInput,
  ResetPasswordInput,
  UpdateUserInput,
  UpdatePlayerProfileInput,
  UpsertMembershipFeeInput,
} from './schemas';

export {
  TACTIC_433_SLOTS,
  PITCH_433_LAYOUT,
  slotsForTactic,
  starterSlotsCount,
} from './tactics';

export type { TacticSlot433, PitchSlot } from './tactics';

export const DEFAULT_TACTIC = '4-3-3' as const;
export const APP_NAME = 'Baba TJBA' as const;
