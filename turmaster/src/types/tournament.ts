export type MatchOutcome = 'p1' | 'draw' | 'p2' | null;

export interface Player {
  id: string;
  name: string;
  initialRating: number;
  active: boolean;
  createdAt: number;
}

export interface Match {
  id: string;
  p1Id: string;
  p2Id: string;
  score1: string;
  score2: string;
  outcome: MatchOutcome;
}

export interface RatingDelta {
  before: number;
  after: number;
  delta: number;
}

export interface SavedRound {
  roundNumber: number;
  timestamp: number;
  matches: Match[];
  byePlayerId: string | null;
  ratingDeltas: Record<string, RatingDelta>;
}

export interface TournamentSettings {
  winPoints: number;
  drawPoints: number;
  lossPoints: number;
  byePoints: number;
  kFactor: number;
  defaultRating: number;
}

export interface PlayerStanding {
  player: Player;
  rank: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  byes: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  rating: number;
  lastDelta: number | null;
  form: ('G' | 'D' | 'M')[];
  remainingOpponentsCount: number;
}

export interface PairingGenerationResult {
  matches: Match[];
  byePlayerId: string | null;
  exhausted: boolean;
  isPartial: boolean;
  verificationPassed: boolean;
  playedUniquePairsCount: number;
  totalUniquePairsCount: number;
  message?: string;
}

export type UserRole = 'super_admin' | 'organizer';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
}

export interface AccountSummary {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  active: boolean;
  createdAt: number;
  tournamentCount: number;
}

export type TournamentStatus = 'active' | 'finished';

export interface Tournament {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  status?: TournamentStatus;
  finishedAt?: number | null;
  players: Player[];
  savedRounds: SavedRound[];
  draftResult: PairingGenerationResult | null;
  settings: TournamentSettings;
  createdAt: number;
  updatedAt: number;
}

export interface PublicTournamentSummary {
  id: string;
  name: string;
  ownerName: string;
  status: TournamentStatus;
  finishedAt: number | null;
  roundsCount: number;
  playersCount: number;
  updatedAt: number;
  standings: PlayerStanding[];
}

export type ActiveTab = 'workspace' | 'standings' | 'history' | 'matrix' | 'accounts';
