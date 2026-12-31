import type { Birthday } from "@baba-tjba/shared";

function isLocalHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

/** Em produção o browser usa /api no mesmo domínio; localhost só no dev. */
export function getApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  const configuredIsLocal =
    !configured || /localhost|127\.0\.0\.1/.test(configured);

  if (configured && !configuredIsLocal) {
    return configured.replace(/\/$/, "");
  }

  if (typeof window !== "undefined" && !isLocalHostname(window.location.hostname)) {
    return "/api";
  }

  if (process.env.VERCEL) {
    return "/api";
  }

  return (configured || "http://localhost:3001/api").replace(/\/$/, "");
}

export function getApiOrigin(): string {
  const apiUrl = getApiUrl();
  if (apiUrl.startsWith("http://") || apiUrl.startsWith("https://")) {
    return new URL(apiUrl).origin;
  }
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return "http://localhost:3000";
}

export type InviteStatus = "pendente" | "primeiro acesso" | "ativo";

export type AccountStatus =
  | "ACTIVE"
  | "BANNED"
  | "CANCELLED"
  | "MEMBERSHIP_FROZEN";

export type AccountActionType =
  | "BAN"
  | "CANCEL"
  | "FREEZE_MEMBERSHIP"
  | "REACTIVATE";

export type PublicUser = {
  id: string;
  name: string;
  phone: string;
  role: string;
  active: boolean;
  accountStatus: AccountStatus;
  accountStatusReason: string | null;
  accountStatusChangedAt: string | null;
  mustChangePassword: boolean;
  onboardingCompleted: boolean;
  inviteStatus: InviteStatus;
  inviteExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PublicAccountAction = {
  id: string;
  userId: string;
  action: AccountActionType;
  justification: string;
  actorId: string | null;
  actorName: string | null;
  createdAt: string;
};

export type CreatedInvite = PublicUser & {
  inviteUrl: string;
  temporaryPin: string;
  inviteExpiresAt: string;
};

export type PublicInvite = {
  name: string;
  phone: string;
  role: string;
  inviteExpiresAt: string;
};

export type AuthResponse = {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
};

export type PlayerProfile = {
  id: string;
  userId: string;
  nickname: string | null;
  birthday: Birthday | null;
  shirtNumber: number | null;
  baviShirtNumber: number | null;
  positions: string[];
  heartTeam: "BAHIA" | "VITORIA" | null;
  createdAt: string;
  updatedAt: string;
};

export type PublicFee = {
  id: string;
  userId: string;
  userName?: string;
  year: number;
  month: number;
  status: "PAID" | "PENDING" | "OVERDUE";
  amountCents: number | null;
  paidAt: string | null;
  notes: string | null;
  billingPaused?: boolean;
};

export type FinanceSettings = {
  memberFeeCents: number;
  guestFeeCents: number;
  updatedAt: string | null;
};

export type FinanceMemberRow = {
  userId: string;
  name: string;
  role: string;
  phone: string;
  feeId: string | null;
  year: number;
  month: number;
  status: "PAID" | "PENDING" | "OVERDUE";
  amountCents: number | null;
  paidAt: string | null;
  notes: string | null;
  eligible: boolean;
  eligibilityReason: string;
  accountStatus: AccountStatus;
  accountStatusReason: string | null;
  accountStatusChangedAt: string | null;
  outsideBilling: boolean;
};

export type FinanceSummary = {
  year: number;
  month: number;
  membersTotal: number;
  membersPaid: number;
  membersPending: number;
  membersOverdue: number;
  membersReceivedCents: number;
  membersPaidWithoutAmount: number;
  guestsTotal: number;
  guestsPaid: number;
  guestsPending: number;
  guestsExempt: number;
  guestsReceivedCents: number;
  totalReceivedCents: number;
  outsideBillingCount: number;
};

export type FinanceMemberDetail = {
  userId: string;
  name: string;
  role: string;
  phone: string;
  active: boolean;
  accountStatus: AccountStatus;
  accountStatusReason: string | null;
  accountStatusChangedAt: string | null;
  eligibility: EligibilityResult;
  year: number;
  months: PublicFee[];
};

export type PublicGuestFee = {
  id: string;
  attendanceId: string;
  matchId: string;
  matchTitle: string | null;
  matchStartsAt: string;
  guestId: string;
  guestName: string;
  broughtByName: string | null;
  status: "PENDING" | "PAID" | "EXEMPT";
  amountCents: number | null;
  paidAt: string | null;
  notes: string | null;
};

export type EligibilityResult = {
  userId: string;
  eligible: boolean;
  reason: string;
  year: number;
  month: number;
  status: "PAID" | "PENDING" | "OVERDUE" | null;
  exempt: boolean;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) return body.message.join(", ");
    if (typeof body.message === "string") return body.message;
  } catch {
    // ignore
  }
  return `Erro HTTP ${res.status}`;
}

let refreshInFlight: Promise<string | null> | null = null;

function accessTokenExpired(token: string, skewMs = 15_000): boolean {
  try {
    const raw = token.split(".")[1] ?? "";
    const padded =
      raw.replace(/-/g, "+").replace(/_/g, "/") +
      "===".slice((raw.length + 3) % 4);
    const payload = JSON.parse(atob(padded)) as {
      exp?: number;
    };
    if (!payload.exp) return false;
    return payload.exp * 1000 <= Date.now() + skewMs;
  } catch {
    return false;
  }
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const { useAuthStore } = await import("@/stores/auth-store");
    const refreshToken = useAuthStore.getState().refreshToken;
    if (!refreshToken) return null;
    try {
      const next = await apiRefresh(refreshToken);
      useAuthStore.getState().setTokens(next);
      return next.accessToken;
    } catch {
      useAuthStore.getState().clearSession();
      return null;
    }
  })().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

export async function ensureAccessToken(): Promise<string | null> {
  const { useAuthStore } = await import("@/stores/auth-store");
  const current = useAuthStore.getState().accessToken;
  if (!current) return null;
  if (!accessTokenExpired(current)) return current;
  return refreshAccessToken();
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string; retried?: boolean } = {},
): Promise<T> {
  const { token, headers, retried, ...rest } = options;
  const res = await fetch(`${getApiUrl()}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  if (
    res.status === 401 &&
    token &&
    !retried &&
    path !== "/auth/refresh" &&
    path !== "/auth/login"
  ) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return request<T>(path, { ...options, token: nextToken, retried: true });
    }
  }

  if (!res.ok) {
    throw new ApiError(await parseError(res), res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export async function apiLogin(
  phone: string,
  password: string,
): Promise<AuthResponse> {
  return request<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ phone, password }),
  });
}

export async function apiMe(accessToken: string): Promise<PublicUser> {
  return request<PublicUser>("/auth/me", { token: accessToken });
}

export async function apiRefresh(
  refreshToken: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  return request("/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export async function apiGetInvite(token: string): Promise<PublicInvite> {
  return request(`/auth/invite/${encodeURIComponent(token)}`);
}

export async function apiChangePassword(
  token: string,
  body: { password: string; confirmPassword: string },
): Promise<PublicUser> {
  return request("/auth/change-password", {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiUpdateOwnName(
  token: string,
  name: string,
): Promise<PublicUser> {
  return request("/users/me", {
    method: "PATCH",
    token,
    body: JSON.stringify({ name }),
  });
}

export async function apiCompleteOnboarding(
  token: string,
  body: {
    name: string;
    nickname: string;
    birthday?: Birthday | null;
    positions: string[];
    heartTeam: "BAHIA" | "VITORIA";
  },
): Promise<PublicUser> {
  return request("/users/me/onboarding", {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiCreateUser(
  token: string,
  body: {
    name: string;
    phone: string;
    role: string;
    birthday?: Birthday | null;
  },
): Promise<CreatedInvite> {
  return request("/users", {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiRegenerateInvite(
  token: string,
  userId: string,
): Promise<CreatedInvite> {
  return request(`/users/${userId}/invite`, {
    method: "POST",
    token,
  });
}

export async function apiGetMyProfile(
  token: string,
): Promise<PlayerProfile> {
  return request("/users/me/profile", { token });
}

export async function apiUpdateMyProfile(
  token: string,
  body: {
    nickname?: string | null;
    birthday?: Birthday | null;
    shirtNumber?: number | null;
    baviShirtNumber?: number | null;
    positions?: string[];
    heartTeam?: string | null;
  },
): Promise<PlayerProfile> {
  return request("/users/me/profile", {
    method: "PATCH",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiFinanceMe(token: string): Promise<{
  fees: PublicFee[];
  eligibility: EligibilityResult;
}> {
  return request("/finance/me", { token });
}

export async function apiListOverdue(
  token: string,
  year?: number,
  month?: number,
): Promise<PublicFee[]> {
  const q = new URLSearchParams();
  if (year) q.set("year", String(year));
  if (month) q.set("month", String(month));
  const qs = q.toString();
  return request(`/finance/overdue${qs ? `?${qs}` : ""}`, { token });
}

export async function apiListUsers(token: string): Promise<PublicUser[]> {
  return request("/users", { token });
}

export async function apiListAccountActions(
  token: string,
  userId: string,
): Promise<PublicAccountAction[]> {
  return request(`/users/${userId}/account-actions`, { token });
}

export async function apiApplyAccountAction(
  token: string,
  userId: string,
  body: { action: AccountActionType; justification: string },
): Promise<PublicUser> {
  return request(`/users/${userId}/account-actions`, {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiUserDirectory(
  token: string,
): Promise<
  Array<{ id: string; name: string; role: string; positions: string[] }>
> {
  return request("/users/directory", { token });
}

export async function apiUpsertFee(
  token: string,
  body: {
    userId: string;
    year: number;
    month: number;
    status: "PAID" | "PENDING" | "OVERDUE";
    amountCents?: number;
    paidAt?: string;
    notes?: string;
  },
): Promise<PublicFee> {
  return request("/finance/fees", {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiFinanceSettings(
  token: string,
): Promise<FinanceSettings> {
  return request("/finance/settings", { token });
}

export async function apiUpdateFinanceSettings(
  token: string,
  body: { memberFeeCents: number; guestFeeCents: number },
): Promise<FinanceSettings> {
  return request("/finance/settings", {
    method: "PATCH",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiFinanceSummary(
  token: string,
  year: number,
  month: number,
): Promise<FinanceSummary> {
  return request(`/finance/summary?year=${year}&month=${month}`, { token });
}

export async function apiFinanceMembers(
  token: string,
  params: {
    year: number;
    month: number;
    q?: string;
    status?: "PAID" | "PENDING" | "OVERDUE";
  },
): Promise<FinanceMemberRow[]> {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
  });
  if (params.q) q.set("q", params.q);
  if (params.status) q.set("status", params.status);
  return request(`/finance/members?${q.toString()}`, { token });
}

export async function apiFinanceMembersOutside(
  token: string,
  params: {
    year: number;
    month: number;
    q?: string;
  },
): Promise<FinanceMemberRow[]> {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
  });
  if (params.q) q.set("q", params.q);
  return request(`/finance/members-outside?${q.toString()}`, { token });
}

export async function apiFinanceMemberDetail(
  token: string,
  userId: string,
  year?: number,
): Promise<FinanceMemberDetail> {
  const qs = year ? `?year=${year}` : "";
  return request(`/finance/members/${userId}${qs}`, { token });
}

export async function apiFinanceGuestFees(
  token: string,
  year: number,
  month: number,
): Promise<PublicGuestFee[]> {
  return request(`/finance/guest-fees?year=${year}&month=${month}`, { token });
}

export type PublicMatch = {
  id: string;
  seasonId: string;
  type: string;
  status: string;
  startsAt: string;
  durationMinutes: number;
  playersPerSide: number;
  tactic: string;
  location: string;
  title: string | null;
  refereeName?: string | null;
  goalkeepers?: Array<{ id: string; name: string }>;
  createdById: string;
  blueCaptainId: string | null;
  yellowCaptainId: string | null;
  blueCaptainName?: string | null;
  yellowCaptainName?: string | null;
  blueTeamColor: string;
  yellowTeamColor: string;
  notes: string | null;
  bannerMessage?: string | null;
  firstPickTeam?: string | null;
  coinTossDone?: boolean;
};

export type PublicAttendance = {
  heartTeam?: string | null;
  positions?: string[];
  id: string;
  matchId: string;
  arrivalOrder: number | null;
  arrivedAt: string;
  eligible: boolean;
  eligibilityReason: string | null;
  kind: "MEMBER" | "GUEST";
  userId: string | null;
  userName: string | null;
  displayName?: string;
  shirtNumber?: number | null;
  userRole: string | null;
  guestId: string | null;
  guestName: string | null;
  broughtByUserId: string | null;
  broughtByName: string | null;
  guestFeeStatus: "PENDING" | "PAID" | "EXEMPT" | null;
  guestFeeAmountCents: number | null;
  guestFeePaidAt: string | null;
};

export async function apiListMatches(token: string): Promise<PublicMatch[]> {
  return request("/matches", { token });
}

export async function apiGetMatch(
  token: string,
  id: string,
): Promise<PublicMatch> {
  return request(`/matches/${id}`, { token });
}

export async function apiCreateMatch(
  token: string,
  body: {
    startsAt: string;
    type?: string;
    durationMinutes?: number;
    location?: string;
    title?: string;
    refereeName?: string;
    goalkeeperIds?: string[];
    blueCaptainId?: string;
    yellowCaptainId?: string;
  },
): Promise<PublicMatch> {
  return request("/matches", {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiOpenAttendance(
  token: string,
  matchId: string,
): Promise<PublicMatch> {
  return request(`/matches/${matchId}/open-attendance`, {
    method: "POST",
    token,
  });
}

export async function apiUpdateMatch(
  token: string,
  matchId: string,
  body: {
    blueCaptainId?: string | null;
    yellowCaptainId?: string | null;
    title?: string;
    bannerMessage?: string | null;
    refereeName?: string | null;
    goalkeeperIds?: string[];
  },
): Promise<PublicMatch> {
  return request(`/matches/${matchId}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiStartPicking(
  token: string,
  matchId: string,
): Promise<PublicMatch> {
  return request(`/matches/${matchId}/start-picking`, {
    method: "POST",
    token,
  });
}

export async function apiListAttendance(
  token: string,
  matchId: string,
): Promise<PublicAttendance[]> {
  return request(`/matches/${matchId}/attendance`, { token });
}

export async function apiAddMemberAttendance(
  token: string,
  matchId: string,
  userId: string,
): Promise<PublicAttendance> {
  return request(`/matches/${matchId}/attendance/members`, {
    method: "POST",
    token,
    body: JSON.stringify({ userId }),
  });
}

export async function apiAddGuestAttendance(
  token: string,
  matchId: string,
  body: { name: string; broughtByUserId: string },
): Promise<PublicAttendance> {
  return request(`/matches/${matchId}/attendance/guests`, {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiRefreshAttendanceEligibility(
  token: string,
  matchId: string,
): Promise<PublicAttendance[]> {
  return request(`/matches/${matchId}/attendance/refresh-eligibility`, {
    method: "POST",
    token,
  });
}

export async function apiRemoveAttendance(
  token: string,
  matchId: string,
  attendanceId: string,
): Promise<{ ok: true }> {
  return request(`/matches/${matchId}/attendance/${attendanceId}`, {
    method: "DELETE",
    token,
  });
}

export async function apiUpdateGuestFee(
  token: string,
  matchId: string,
  attendanceId: string,
  body: {
    status: "PENDING" | "PAID" | "EXEMPT";
    amountCents?: number;
    paidAt?: string;
    notes?: string;
  },
): Promise<PublicGuestFee> {
  return request(`/matches/${matchId}/attendance/${attendanceId}/guest-fee`, {
    method: "PATCH",
    token,
    body: JSON.stringify(body),
  });
}

export type PositionFitLevel = "ideal" | "ok" | "mismatch" | "unknown";

export type PublicMatchPlayer = {
  id: string;
  matchId: string;
  attendanceId: string;
  team: string;
  isStarter: boolean;
  slot: string | null;
  pickOrder: number;
  displayName: string;
  shirtNumber?: number | null;
  kind: "MEMBER" | "GUEST";
  userId?: string | null;
  fitLevel?: PositionFitLevel;
};

export type LineupAvailablePlayer = PublicAttendance & {
  positions: string[];
  canPick?: boolean;
  allowedTeam?: string;
};

export type LineupState = {
  matchId: string;
  status: string;
  phase: "TACTICS" | "DRAFT" | "READY";
  tactic: string;
  blueTactic: string;
  yellowTactic: string;
  blueTacticConfirmed: boolean;
  yellowTacticConfirmed: boolean;
  blueLineupConfirmed?: boolean;
  yellowLineupConfirmed?: boolean;
  firstPickTeam: string | null;
  coinTossDone: boolean;
  playersPerSide: number;
  blueTeamColor: string;
  yellowTeamColor: string;
  blueCaptainId: string | null;
  yellowCaptainId: string | null;
  blueCaptainName: string | null;
  yellowCaptainName: string | null;
  currentTurn: string;
  isBavi?: boolean;
  blueCaptainMovable?: boolean;
  yellowCaptainMovable?: boolean;
  blueCaptainPositions?: string[];
  yellowCaptainPositions?: string[];
  openSlots: { slotId: string; label: string }[];
  blueOpenSlots?: { slotId: string; label: string }[];
  yellowOpenSlots?: { slotId: string; label: string }[];
  available: LineupAvailablePlayer[];
  blue: PublicMatchPlayer[];
  yellow: PublicMatchPlayer[];
  slots: string[];
};

export async function apiGetLineup(
  token: string,
  matchId: string,
): Promise<LineupState> {
  return request(`/matches/${matchId}/lineup`, { token });
}

export async function apiCoinToss(
  token: string,
  matchId: string,
): Promise<LineupState> {
  return request(`/matches/${matchId}/lineup/coin-toss`, {
    method: "POST",
    token,
  });
}

export async function apiConfirmTeamLineup(
  token: string,
  matchId: string,
  team: string,
): Promise<LineupState> {
  return request(`/matches/${matchId}/lineup/confirm-team`, {
    method: "POST",
    token,
    body: JSON.stringify({ team }),
  });
}

export async function apiReopenTeamLineup(
  token: string,
  matchId: string,
  team: string,
): Promise<LineupState> {
  return request(`/matches/${matchId}/lineup/reopen-team`, {
    method: "POST",
    token,
    body: JSON.stringify({ team }),
  });
}

export async function apiConfirmTeamTactic(
  token: string,
  matchId: string,
  body: { team: string; tactic: string },
): Promise<LineupState> {
  return request(`/matches/${matchId}/lineup/team-tactic`, {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiPreviewTeamTactic(
  token: string,
  matchId: string,
  body: { team: string; tactic: string },
): Promise<LineupState> {
  return request(`/matches/${matchId}/lineup/team-tactic-preview`, {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiGoLive(
  token: string,
  matchId: string,
): Promise<PublicMatch> {
  return request(`/matches/${matchId}/go-live`, {
    method: "POST",
    token,
  });
}

export type PublicMatchEvent = {
  id: string;
  matchId: string;
  type: string;
  attendanceId: string;
  playerName: string;
  relatedAttendanceId: string | null;
  relatedPlayerName: string | null;
  team: string;
  minute: number | null;
  createdAt: string;
};

export type MatchScoreboard = {
  matchId: string;
  status: string;
  blueTeamColor: string;
  yellowTeamColor: string;
  blueScore: number;
  yellowScore: number;
  events: PublicMatchEvent[];
};

export type PublicRating = {
  id: string;
  matchId: string;
  attendanceId: string;
  playerName: string;
  rating: number;
  kind: "MEMBER" | "GUEST";
  userId: string | null;
};

export type RankingRow = {
  key: string;
  userId: string | null;
  name: string;
  isGuest: boolean;
  value: number;
  matches?: number;
};

export type RankingsOverview = {
  year: number;
  goals: RankingRow[];
  assists: RankingRow[];
  motm: RankingRow[];
  captains: RankingRow[];
};

export type MotmCandidate = {
  attendanceId: string;
  playerName: string;
  kind: "MEMBER" | "GUEST";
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

export async function apiGetScoreboard(
  token: string,
  matchId: string,
): Promise<MatchScoreboard> {
  return request(`/matches/${matchId}/scoreboard`, { token });
}

export async function apiCreateEvent(
  token: string,
  matchId: string,
  body: {
    type: string;
    attendanceId: string;
    relatedAttendanceId?: string;
    minute?: number;
  },
): Promise<PublicMatchEvent> {
  return request(`/matches/${matchId}/events`, {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiDeleteEvent(
  token: string,
  matchId: string,
  eventId: string,
): Promise<{ ok: true }> {
  return request(`/matches/${matchId}/events/${eventId}`, {
    method: "DELETE",
    token,
  });
}

export async function apiFinishMatch(
  token: string,
  matchId: string,
): Promise<MatchScoreboard> {
  return request(`/matches/${matchId}/finish`, {
    method: "POST",
    token,
  });
}

export async function apiCloseMatch(
  token: string,
  matchId: string,
): Promise<PublicMatch> {
  return request(`/matches/${matchId}/close`, {
    method: "POST",
    token,
  });
}

export async function apiReopenMatch(
  token: string,
  matchId: string,
): Promise<PublicMatch> {
  return request(`/matches/${matchId}/reopen`, {
    method: "POST",
    token,
  });
}

export async function apiGetMotm(
  token: string,
  matchId: string,
): Promise<MotmState> {
  return request(`/matches/${matchId}/motm`, { token });
}

export async function apiCastMotmVote(
  token: string,
  matchId: string,
  attendanceId: string,
): Promise<MotmState> {
  return request(`/matches/${matchId}/motm`, {
    method: "POST",
    token,
    body: JSON.stringify({ attendanceId }),
  });
}

export async function apiGetRankings(
  token: string,
  year?: number,
): Promise<RankingsOverview> {
  const qs = year ? `?year=${year}` : "";
  return request(`/rankings${qs}`, { token });
}

export async function apiGetLineupPlayers(
  token: string,
  matchId: string,
): Promise<LineupState> {
  return request(`/matches/${matchId}/lineup`, { token });
}

export type BaviSeason = number | "all";

export type BaviStandings = {
  year: number | null;
  bahiaWins: number;
  vitoriaWins: number;
  bahiaGoals: number;
  vitoriaGoals: number;
  leader: "BAHIA" | "VITORIA" | null;
  editions: Array<{
    id: string;
    matchId: string;
    year: number | null;
    bahiaScore: number;
    vitoriaScore: number;
    winner: "BAHIA" | "VITORIA" | null;
    editionNumber: number;
    matchTitle: string | null;
    startsAt: string | null;
    matchStatus: string | null;
  }>;
};

export type BaviClubStats = {
  club: "BAHIA" | "VITORIA";
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  goalsPerMatch: number;
  cleanSheets: number;
  yellowCards: number;
  redCards: number;
  blueCards: number;
  longestWinStreak: number;
  biggestWin: {
    matchId: string;
    editionNumber: number;
    goalsFor: number;
    goalsAgainst: number;
  } | null;
};

export type BaviPlayerStat = {
  key: string;
  userId: string | null;
  name: string;
  isGuest: boolean;
  value: number;
};

export type BaviPlayerCards = {
  key: string;
  userId: string | null;
  name: string;
  isGuest: boolean;
  yellow: number;
  red: number;
  blue: number;
  total: number;
};

export type BaviStats = {
  year: number | null;
  matches: number;
  bahia: BaviClubStats;
  vitoria: BaviClubStats;
  scorers: BaviPlayerStat[];
  assists: BaviPlayerStat[];
  cards: BaviPlayerCards[];
  motm: BaviPlayerStat[];
  craques: BaviPlayerStat[];
  captains: BaviPlayerStat[];
  appearances: BaviPlayerStat[];
  editions: Array<{
    matchId: string;
    year: number | null;
    editionNumber: number;
    matchTitle: string | null;
    startsAt: string | null;
    bahiaScore: number;
    vitoriaScore: number;
    winner: "BAHIA" | "VITORIA" | null;
    goals: Array<{
      playerName: string;
      assistName: string | null;
      team: "BAHIA" | "VITORIA";
      minute: number | null;
    }>;
  }>;
  highlights: {
    topScorer: BaviPlayerStat | null;
    topCards: BaviPlayerCards | null;
    craques: BaviPlayerStat[];
    biggestPlacar: {
      matchId: string;
      year: number | null;
      editionNumber: number;
      bahiaScore: number;
      vitoriaScore: number;
      winner: "BAHIA" | "VITORIA" | null;
    } | null;
  };
};

export type SeasonAward = {
  id: string;
  category: string;
  slot: string | null;
  userId: string;
  userName: string;
  source: string;
  votesCount: number;
  statsValue: number | null;
};

export type AwardsEdition = { year: number; awards: SeasonAward[] };

export type FairPlayCandidate = {
  userId: string;
  name: string;
  cards: number;
  matches: number;
};

export type AwardsSession = {
  year: number;
  session: {
    id: string | null;
    status: string;
    title: string;
    seasonId: string | null;
    published: boolean;
  };
  voteCategories: string[];
  xiSlots: string[];
  fairPlayCandidates: FairPlayCandidate[];
  awards: SeasonAward[];
};

export async function apiAwardsHistory(token: string): Promise<AwardsEdition[]> {
  return request("/awards/history", { token });
}

export async function apiRankingYears(token: string): Promise<number[]> {
  return request("/rankings/years", { token });
}

export async function apiBaviStandings(
  token: string,
  year?: BaviSeason,
): Promise<BaviStandings> {
  const qs = year ? `?year=${year}` : "";
  return request(`/bavi/standings${qs}`, { token });
}

export async function apiBaviStats(
  token: string,
  year?: BaviSeason,
): Promise<BaviStats> {
  const qs = year ? `?year=${year}` : "";
  return request(`/bavi/stats${qs}`, { token });
}

export async function apiBaviSync(
  token: string,
  matchId: string,
): Promise<unknown> {
  return request(`/bavi/sync/${matchId}`, { method: "POST", token });
}

export async function apiAwardsSession(
  token: string,
  year?: number,
): Promise<AwardsSession> {
  const qs = year ? `?year=${year}` : "";
  return request(`/awards${qs}`, { token });
}

export async function apiAwardsOpen(
  token: string,
  year?: number,
): Promise<unknown> {
  const qs = year ? `?year=${year}` : "";
  return request(`/awards/open${qs}`, { method: "POST", token });
}

export async function apiAwardsClose(
  token: string,
  year?: number,
): Promise<unknown> {
  const qs = year ? `?year=${year}` : "";
  return request(`/awards/close${qs}`, { method: "POST", token });
}

export async function apiAwardsPublish(
  token: string,
  year?: number,
): Promise<AwardsSession> {
  const qs = year ? `?year=${year}` : "";
  return request(`/awards/publish${qs}`, { method: "POST", token });
}

export async function apiCastVote(
  token: string,
  body: { category: string; nomineeUserId: string; slot?: string },
  year?: number,
): Promise<{ ok: true }> {
  const qs = year ? `?year=${year}` : "";
  return request(`/awards/vote${qs}`, {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiMyVotes(
  token: string,
  year?: number,
): Promise<
  Array<{
    category: string;
    slot: string | null;
    nomineeUserId: string;
    nomineeName: string;
  }>
> {
  const qs = year ? `?year=${year}` : "";
  return request(`/awards/my-votes${qs}`, { token });
}

export type Announcement = {
  id: string;
  title: string;
  body: string;
  authorName: string;
  publishedAt: string | null;
  createdAt: string;
};

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
};

export type MatchSharePayload = {
  matchId: string;
  title: string;
  startsAt: string;
  location: string;
  durationMinutes: number;
  playersPerSide: number;
  tactic: string;
  type: string;
  status: string;
  blueCaptainName: string | null;
  yellowCaptainName: string | null;
  blueTeamColor: string;
  yellowTeamColor: string;
  refereeName?: string | null;
  goalkeepers?: Array<{ id: string; name: string }>;
  slogan: string;
  bannerMessage: string;
  whatsappText: string;
  appLink: string;
};

export async function apiListAnnouncements(
  token: string,
): Promise<Announcement[]> {
  return request("/announcements", { token });
}

export async function apiCreateAnnouncement(
  token: string,
  body: { title: string; body: string; publish?: boolean },
): Promise<Announcement> {
  return request("/announcements", {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function apiDeleteAnnouncement(
  token: string,
  id: string,
): Promise<{ ok: true }> {
  return request(`/announcements/${id}`, { method: "DELETE", token });
}

export async function apiListNotifications(
  token: string,
): Promise<AppNotification[]> {
  return request("/notifications", { token });
}

export async function apiUnreadCount(
  token: string,
): Promise<{ count: number }> {
  return request("/notifications/unread-count", { token });
}

export async function apiMarkNotificationRead(
  token: string,
  id: string,
): Promise<{ ok: true }> {
  return request(`/notifications/${id}/read`, { method: "POST", token });
}

export async function apiMarkAllNotificationsRead(
  token: string,
): Promise<{ ok: true }> {
  return request("/notifications/read-all", { method: "POST", token });
}

export async function apiSharePayload(
  token: string,
  matchId: string,
): Promise<MatchSharePayload> {
  return request(`/matches/${matchId}/share-payload`, { token });
}

export type TideKind = "HIGH" | "LOW";

export type TideEvent = {
  time: string;
  hour: number;
  minute: number;
  level: number;
  kind: TideKind;
  label: string;
};

export type TideDay = {
  day: number;
  weekday: string;
  isSaturday: boolean;
  isToday: boolean;
  events: TideEvent[];
  babaHint: string | null;
};

export type TideMonth = {
  location: string;
  harborId: string;
  harborName: string;
  timezone: string;
  meanLevel: number;
  year: number;
  month: number;
  monthName: string;
  source: string;
  days: TideDay[];
};

export type TideNow = {
  location: string;
  harborName: string;
  timezone: string;
  meanLevel: number;
  now: string;
  date: string;
  today: TideDay | null;
  nextEvent: (TideEvent & { day: number; weekday: string }) | null;
  trend: "RISING" | "FALLING" | null;
  trendLabel: string;
};

export async function apiTidesNow(token: string): Promise<TideNow> {
  return request("/tides/now", { token });
}

export async function apiTidesMonth(
  token: string,
  month?: number,
): Promise<TideMonth> {
  const qs = month ? `?month=${month}` : "";
  return request(`/tides${qs}`, { token });
}
