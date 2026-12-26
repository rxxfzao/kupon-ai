export type SportType = 'football' | 'basketball';

export interface LeagueConfig {
  id: string;
  espnSport: 'soccer' | 'basketball';
  espnSlug: string;
  name: string;
  shortName: string;
  flag: string;
  sport: SportType;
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

export interface MatchOdds {
  home: number;
  draw?: number; // undefined for basketball
  away: number;
  over15?: number;
  over25?: number;
  under25?: number;
  over35?: number;
  bttsYes?: number;
  bttsNo?: number;
  totalLine?: number; // e.g. 224.5 for NBA
  isEstimated: boolean;
}

export interface ScoreProb {
  score: string;
  probability: number; // 0..100
}

export interface MarketRow {
  market: string;
  odds: number;
  probability: number; // 0..100
  fairOdds: number;
  valueEdge: number; // %
  kellyUnit: number; // 0..10 recommended unit
}

export interface AIPick {
  market: string;
  odds: number;
  probability: number; // 0..100
  valueEdge: number; // percentage edge e.g. +8.4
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
  marketTable: MarketRow[];
  homeWinProb: number;
  drawProb: number;
  awayWinProb: number;
  over15Prob?: number;
  over25Prob?: number;
  over35Prob?: number;
  bttsProb?: number;
  expectedHomeGoals?: number;
  expectedAwayGoals?: number;
  bestPick: AIPick;
  alternativePicks: AIPick[];
  riskLevel: 'Düşük' | 'Orta' | 'Yüksek';
  dataQuality: 'Pro (Gerçek Lig İstatistiği)' | 'Standart (Form Bazlı)';
}

export interface Match {
  id: string;
  espnEventId?: string;
  espnSport?: 'soccer' | 'basketball';
  espnSlug?: string;
  leagueId: string;
  leagueName: string;
  leagueFlag: string;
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
  atVs: string; // 'vs' or '@'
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

export interface DeepMatchReport {
  venue?: string;
  city?: string;
  homeRecent: TeamRecentProfile;
  awayRecent: TeamRecentProfile;
  h2hSummary: string;
  h2hGames: H2HMatch[];
  h2hAvgGoals?: number;
  h2hOver25Rate?: number;
  h2hBttsRate?: number;
  proVerdict: string[];
  sharpAlerts: string[];
}

export interface CouponSelection {
  matchId: string;
  matchName: string;
  leagueName: string;
  leagueFlag: string;
  sport: SportType;
  market: string;
  odds: number;
  probability: number;
  confidence: AIPick['confidence'];
  matchDate: string;
}

export interface CouponAnalysisResult {
  totalOdds: number;
  stake: number;
  potentialPayout: number;
  combinedProbability: number;
  riskScore: number; // 0..100
  riskLabel: 'Sağlam Kupon' | 'Dengeli Kupon' | 'Riskli Kupon' | 'Bomba / Sürpriz';
  verdict: string;
  weakestLink: {
    matchName: string;
    market: string;
    odds: number;
    reason: string;
  } | null;
  suggestions: string[];
  whatsappText: string;
}

export interface SavedCoupon {
  id: string;
  name: string;
  createdAt: string;
  stake: number;
  totalOdds: number;
  selections: CouponSelection[];
  status: 'bekliyor' | 'tuttu' | 'yattı';
}
