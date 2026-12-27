export type SportType = 'football' | 'basketball';

export interface LeagueConfig {
  id: string;
  espnSport: 'soccer' | 'basketball';
  espnSlug: string;
  name: string;
  shortName: string;
  countryCode: string; // e.g. 'TR', 'EN', 'ES', 'EU', 'US'
  sport: SportType;
  priority: number; // lower = shown higher in bulletin
}

export interface TeamStandingStats {
  rank: number;
  totalTeams: number;
  points: number;
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  goalsForPerGame: number;
  goalsAgainstPerGame: number;
  ppg: number;
  attackIndex: number; // 100 = league average
  defenseIndex: number; // 100 = league average (>100 = better defense / fewer conceded)
}

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  logo?: string;
  form: string; // e.g. "WWDLW"
  record: string; // e.g. "12-3-2" or "21-9"
  winRate: number; // 0..1
  standing?: TeamStandingStats;
}

export interface OddsMovement {
  market: string; // e.g. 'MS 1', 'MS 2', '2.5 Üst'
  openOdds: number;
  currentOdds: number;
  dropPct: number; // positive = odd dropped (sharp money inflow)
}

export interface MatchOdds {
  home: number;
  draw?: number;
  away: number;
  over15?: number;
  over25?: number;
  under25?: number;
  over35?: number;
  bttsYes?: number;
  bttsNo?: number;
  totalLine?: number;
  isEstimated: boolean;
  movements?: OddsMovement[];
  biggestDrop?: OddsMovement;
}

export interface ScoreProb {
  score: string;
  home: number;
  away: number;
  probability: number; // 0..100
}

export interface MarketRow {
  market: string;
  category: 'taraf' | 'gol' | 'ozel';
  odds: number;
  probability: number; // 0..100
  fairOdds: number;
  valueEdge: number; // %
  kellyUnit: number; // 1..10
}

export interface AIPick {
  market: string;
  odds: number;
  probability: number; // 0..100
  valueEdge: number; // %
  kellyUnit: number; // 1..10
  confidence: 'Banko' | 'Güçlü' | 'Değerli' | 'Sürpriz';
  reason: string;
}

export interface MatchAnalysis {
  summary: string;
  tacticalNote: string;
  motivationNote: string;
  keyFactors: string[];
  riskWarning: string;
  predictedScore: string;
  topScores: ScoreProb[];
  /** 5x5 matrix [homeGoals 0..4][awayGoals 0..4] in % (0..100) */
  scoreMatrix: number[][];
  marketTable: MarketRow[];
  homeWinProb: number;
  drawProb: number;
  awayWinProb: number;
  over15Prob?: number;
  over25Prob?: number;
  over35Prob?: number;
  bttsProb?: number;
  firstHalfOver05Prob?: number;
  expectedHomeGoals?: number;
  expectedAwayGoals?: number;
  bestPick: AIPick;
  alternativePicks: AIPick[];
  riskLevel: 'Düşük' | 'Orta' | 'Yüksek';
  dataQuality: 'Pro' | 'Standart';
  /** 0..100 overall interest / edge rating for spotlighting matches */
  spotlightScore: number;
}

export interface Match {
  id: string;
  espnEventId?: string;
  espnSport?: 'soccer' | 'basketball';
  espnSlug?: string;
  leagueId: string;
  leagueName: string;
  leagueShortName: string;
  countryCode: string;
  leaguePriority: number;
  sport: SportType;
  date: string; // ISO string
  status: 'upcoming' | 'live' | 'finished';
  statusDetail: string;
  homeTeam: TeamInfo;
  awayTeam: TeamInfo;
  homeScore?: number;
  awayScore?: number;
  odds: MatchOdds;
  analysis: MatchAnalysis;
}

export interface RecentGame {
  date: string;
  opponent: string;
  atVs: string;
  score: string;
  goalsFor: number;
  goalsAgainst: number;
  result: 'G' | 'B' | 'M';
  competition: string;
}

export interface TeamRecentProfile {
  games: RecentGame[];
  avgGoalsFor: number;
  avgGoalsAgainst: number;
  over25Rate: number; // 0..100
  bttsRate: number; // 0..100
  cleanSheetRate: number; // 0..100
  recentPpg: number;
  trend: 'Yükselişte' | 'Stabil' | 'Düşüşte';
}

export interface H2HMatch {
  date: string;
  title: string;
  score: string;
  totalGoals: number;
  btts: boolean;
}

export interface MatchLeaderItem {
  teamName: string;
  category: string;
  playerName: string;
  statValue: string;
}

export interface MatchNewsItem {
  headline: string;
  description?: string;
  url?: string;
  published?: string;
}

export interface InjuryItem {
  teamName: string;
  playerName: string;
  position?: string;
  status: string; // e.g. 'Out', 'Questionable', 'Day-To-Day'
  detail?: string;
}

export interface SignalAttribution {
  label: string;
  impact: string; // e.g. '+0.24 xG', '+5%', 'Dengeli'
  direction: 'home' | 'away' | 'over' | 'under' | 'neutral';
  detail: string;
}

export interface CalibratedProjection {
  homeXg?: number;
  awayXg?: number;
  homeWinProb: number;
  drawProb: number;
  awayWinProb: number;
  over25Prob?: number;
  bttsProb?: number;
  recommendedMarket: string;
  signals: SignalAttribution[];
}

export interface DeepMatchReport {
  venue?: string;
  city?: string;
  attendance?: number;
  homeRestDays?: number;
  awayRestDays?: number;
  homeRecent: TeamRecentProfile;
  awayRecent: TeamRecentProfile;
  h2hSummary: string;
  h2hGames: H2HMatch[];
  h2hAvgGoals?: number;
  h2hOver25Rate?: number;
  h2hBttsRate?: number;
  leaders: MatchLeaderItem[];
  news: MatchNewsItem[];
  injuries: InjuryItem[];
  calibrated?: CalibratedProjection;
  proVerdict: string[];
  sharpAlerts: string[];
}

export interface StructuredAIComment {
  engine: string;
  warning?: string;
  scenario: string;
  primaryPick: string;
  contrarianPick: string;
  trapWarning: string;
  verdictBadge: string;
}

export interface CouponSelection {
  matchId: string;
  matchName: string;
  leagueName: string;
  countryCode: string;
  sport: SportType;
  market: string;
  odds: number;
  probability: number;
  confidence: AIPick['confidence'];
  matchDate: string;
  isCustomOdd?: boolean;
}

export interface SystemBetBreakdown {
  systemLabel: string; // e.g. "Sistem 3/4"
  comboCount: number;
  stakePerCombo: number;
  minReturnIfOneMisses: number;
  maxReturnIfAllHit: number;
  probAtLeastNMinus1: number; // 0..100
}

export interface CouponSimulationResult {
  iterations: number;
  hitProbability: number; // 0..100
  expectedValueTL: number;
  expectedRoiPct: number;
  systemBreakdown: SystemBetBreakdown | null;
}

export interface CouponAnalysisResult {
  totalOdds: number;
  stake: number;
  potentialPayout: number;
  combinedProbability: number;
  riskScore: number; // 0..100
  riskLabel: 'Sağlam' | 'Dengeli' | 'Riskli' | 'Sürpriz';
  verdict: string;
  weakestLink: {
    matchName: string;
    market: string;
    odds: number;
    probability: number;
    reason: string;
  } | null;
  suggestions: string[];
  simulation: CouponSimulationResult;
  whatsappText: string;
}

export interface CustomValueResult {
  customOdds: number;
  fairOdds: number;
  modelProb: number;
  impliedProb: number;
  valueEdgePct: number;
  kellyPct: number;
  kellyUnit: number;
  verdict: 'Güçlü Değer' | 'Pozitif Değer' | 'Adil Oran' | 'Değersiz (Pas Geç)';
}

export interface SavedCoupon {
  id: string;
  name: string;
  author: string;
  createdAt: string;
  stake: number;
  totalOdds: number;
  selections: CouponSelection[];
  status: 'bekliyor' | 'tuttu' | 'yattı';
}
