import {
  analyzeBasketballMatch,
  analyzeFootballMatch,
  parseRecordWinRate,
} from './analysis';
import {
  DeepMatchReport,
  H2HMatch,
  LeagueConfig,
  Match,
  MatchLeaderItem,
  MatchNewsItem,
  MatchOdds,
  RecentGame,
  TeamInfo,
  TeamRecentProfile,
  TeamStandingStats,
} from './types';

export const LEAGUES: LeagueConfig[] = [
  {
    id: 'tur.1',
    espnSport: 'soccer',
    espnSlug: 'tur.1',
    name: 'Trendyol Süper Lig',
    shortName: 'Süper Lig',
    countryCode: 'TR',
    sport: 'football',
    priority: 1,
  },
  {
    id: 'uefa.champions',
    espnSport: 'soccer',
    espnSlug: 'uefa.champions',
    name: 'Şampiyonlar Ligi',
    shortName: 'UCL',
    countryCode: 'EU',
    sport: 'football',
    priority: 2,
  },
  {
    id: 'eng.1',
    espnSport: 'soccer',
    espnSlug: 'eng.1',
    name: 'Premier League',
    shortName: 'Premier Lig',
    countryCode: 'EN',
    sport: 'football',
    priority: 3,
  },
  {
    id: 'esp.1',
    espnSport: 'soccer',
    espnSlug: 'esp.1',
    name: 'La Liga',
    shortName: 'La Liga',
    countryCode: 'ES',
    sport: 'football',
    priority: 4,
  },
  {
    id: 'ita.1',
    espnSport: 'soccer',
    espnSlug: 'ita.1',
    name: 'Serie A',
    shortName: 'Serie A',
    countryCode: 'IT',
    sport: 'football',
    priority: 5,
  },
  {
    id: 'ger.1',
    espnSport: 'soccer',
    espnSlug: 'ger.1',
    name: 'Bundesliga',
    shortName: 'Bundesliga',
    countryCode: 'DE',
    sport: 'football',
    priority: 6,
  },
  {
    id: 'uefa.europa',
    espnSport: 'soccer',
    espnSlug: 'uefa.europa',
    name: 'UEFA Avrupa Ligi',
    shortName: 'UEL',
    countryCode: 'EU',
    sport: 'football',
    priority: 7,
  },
  {
    id: 'uefa.europa.conf',
    espnSport: 'soccer',
    espnSlug: 'uefa.europa.conf',
    name: 'UEFA Konferans Ligi',
    shortName: 'UECL',
    countryCode: 'EU',
    sport: 'football',
    priority: 8,
  },
  {
    id: 'fra.1',
    espnSport: 'soccer',
    espnSlug: 'fra.1',
    name: 'Ligue 1',
    shortName: 'Ligue 1',
    countryCode: 'FR',
    sport: 'football',
    priority: 9,
  },
  {
    id: 'ned.1',
    espnSport: 'soccer',
    espnSlug: 'ned.1',
    name: 'Eredivisie',
    shortName: 'Eredivisie',
    countryCode: 'NL',
    sport: 'football',
    priority: 10,
  },
  {
    id: 'por.1',
    espnSport: 'soccer',
    espnSlug: 'por.1',
    name: 'Primeira Liga',
    shortName: 'Primeira Liga',
    countryCode: 'PT',
    sport: 'football',
    priority: 11,
  },
  {
    id: 'tur.2',
    espnSport: 'soccer',
    espnSlug: 'tur.2',
    name: 'TFF 1. Lig',
    shortName: '1. Lig',
    countryCode: 'TR',
    sport: 'football',
    priority: 12,
  },
  {
    id: 'nba',
    espnSport: 'basketball',
    espnSlug: 'nba',
    name: 'NBA Basketbol',
    shortName: 'NBA',
    countryCode: 'US',
    sport: 'basketball',
    priority: 13,
  },
];

function moneylineToDecimal(ml: number | undefined): number | undefined {
  if (!ml || isNaN(ml) || ml === 0) return undefined;
  const dec = ml > 0 ? 1 + ml / 100 : 1 + 100 / Math.abs(ml);
  return Math.max(1.05, Math.round(dec * 100) / 100);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractEspnOdds(comp: any): Partial<MatchOdds> {
  const oddsObj = comp?.odds?.[0];
  if (!oddsObj) return {};

  const homeMl = oddsObj?.homeTeamOdds?.moneyLine;
  const awayMl = oddsObj?.awayTeamOdds?.moneyLine;
  const drawMl = oddsObj?.drawOdds?.moneyLine;
  const overUnder =
    typeof oddsObj?.overUnder === 'number' ? oddsObj.overUnder : undefined;

  return {
    home: moneylineToDecimal(homeMl),
    away: moneylineToDecimal(awayMl),
    draw: moneylineToDecimal(drawMl),
    totalLine: overUnder,
  };
}

/**
 * Fetch real league standings table (goals scored, conceded, rank, points, attackIndex, defenseIndex)
 */
async function fetchLeagueStandings(league: LeagueConfig): Promise<{
  byTeamId: Map<string, TeamStandingStats>;
  leagueAvgGoals: number;
}> {
  const byTeamId = new Map<string, TeamStandingStats>();
  if (league.sport !== 'football') {
    return { byTeamId, leagueAvgGoals: 1.38 };
  }

  const url = `https://site.api.espn.com/apis/v2/sports/soccer/${league.espnSlug}/standings`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 600 },
      headers: { 'User-Agent': 'KuponAI/3.0' },
    });
    if (!res.ok) return { byTeamId, leagueAvgGoals: 1.38 };
    const data = await res.json();

    // Collect entries across all children groups safely
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawEntries: any[] = [];
    const children = Array.isArray(data?.children) ? data.children : [];
    for (const child of children) {
      const list = child?.standings?.entries;
      if (Array.isArray(list)) {
        rawEntries.push(...list);
      }
    }

    const totalTeams = rawEntries.length || 18;
    let totalGoals = 0;
    let totalGames = 0;

    interface RawRow {
      teamId: string;
      rank: number;
      points: number;
      gp: number;
      wins: number;
      draws: number;
      losses: number;
      gf: number;
      ga: number;
      gfPerGame: number;
      gaPerGame: number;
      ppg: number;
    }

    const rows: RawRow[] = [];

    for (const entry of rawEntries) {
      const teamId = String(entry?.team?.id ?? '');
      if (!teamId) continue;

      const statMap = new Map<string, number>();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const st of entry?.stats ?? []) {
        const val =
          typeof st.value === 'number' ? st.value : parseFloat(st.displayValue);
        if (!isNaN(val)) statMap.set(st.name, val);
      }

      const gp = statMap.get('gamesPlayed') ?? 0;
      const gf = statMap.get('pointsFor') ?? 0;
      const ga = statMap.get('pointsAgainst') ?? 0;
      const wins = statMap.get('wins') ?? 0;
      const draws = statMap.get('ties') ?? 0;
      const losses = statMap.get('losses') ?? 0;
      const points = statMap.get('points') ?? wins * 3 + draws;
      const rank = statMap.get('rank') ?? 0;

      totalGoals += gf;
      totalGames += gp;

      rows.push({
        teamId,
        rank,
        points,
        gp,
        wins,
        draws,
        losses,
        gf,
        ga,
        gfPerGame: gp > 0 ? gf / gp : 1.35,
        gaPerGame: gp > 0 ? ga / gp : 1.35,
        ppg: gp > 0 ? points / gp : 1.3,
      });
    }

    const leagueAvgGoals =
      totalGames > 10
        ? Math.max(1.05, Math.min(1.85, totalGoals / totalGames))
        : 1.38;

    for (const row of rows) {
      const attackIndex = Math.round((row.gfPerGame / leagueAvgGoals) * 100);
      const defenseIndex = Math.round(
        (leagueAvgGoals / Math.max(0.3, row.gaPerGame)) * 100
      );

      byTeamId.set(row.teamId, {
        rank: row.rank,
        totalTeams,
        points: row.points,
        gamesPlayed: row.gp,
        wins: row.wins,
        draws: row.draws,
        losses: row.losses,
        goalsFor: row.gf,
        goalsAgainst: row.ga,
        goalDiff: row.gf - row.ga,
        goalsForPerGame: row.gfPerGame,
        goalsAgainstPerGame: row.gaPerGame,
        ppg: row.ppg,
        attackIndex,
        defenseIndex,
      });
    }

    return { byTeamId, leagueAvgGoals };
  } catch {
    return { byTeamId, leagueAvgGoals: 1.38 };
  } finally {
    clearTimeout(timer);
  }
}

function parseTeam(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  competitor: any,
  sport: 'football' | 'basketball',
  standingsMap: Map<string, TeamStandingStats>
): TeamInfo {
  const team = competitor?.team ?? {};
  const id = String(team.id ?? Math.random());
  const record = competitor?.records?.[0]?.summary ?? '';
  const form = competitor?.form ?? '';
  const standing = standingsMap.get(id);

  return {
    id,
    name: team.displayName ?? team.name ?? 'Takım',
    shortName: team.shortDisplayName ?? team.abbreviation ?? team.name ?? 'TKM',
    logo: team.logo,
    form,
    record:
      record ||
      (standing ? `${standing.wins}-${standing.draws}-${standing.losses}` : ''),
    winRate: standing
      ? standing.ppg / 3
      : parseRecordWinRate(record, sport),
    standing,
  };
}

function formatDateYYYYMMDD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

function getUpcomingDateKeys(): string[] {
  const now = new Date();
  // Include yesterday UTC (for late-night live games like NBA) + today + next 3 days
  return [-1, 0, 1, 2, 3].map((offset) => {
    const d = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    return formatDateYYYYMMDD(d);
  });
}

async function fetchLeagueDayEvents(
  league: LeagueConfig,
  dateKey: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any[]> {
  const url = `https://site.api.espn.com/apis/site/v2/sports/${league.espnSport}/${league.espnSlug}/scoreboard?dates=${dateKey}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 120 },
      headers: { 'User-Agent': 'SahaIddaa/4.0' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.events) ? data.events : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLeagueMatches(
  league: LeagueConfig,
  dateKeys: string[]
): Promise<Match[]> {
  try {
    const [dayResults, standingsData] = await Promise.all([
      Promise.all(dateKeys.map((dk) => fetchLeagueDayEvents(league, dk))),
      fetchLeagueStandings(league),
    ]);

    // Deduplicate events across days and filter out stale finished matches
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const seenIds = new Set<string>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const events: any[] = [];
    const nowMs = Date.now();
    const maxFutureMs = nowMs + 5 * 24 * 60 * 60 * 1000;

    for (const dayEvents of dayResults) {
      for (const ev of dayEvents) {
        const evId = String(ev?.id ?? '');
        if (!evId || seenIds.has(evId)) continue;
        seenIds.add(evId);

        const state = ev?.status?.type?.state;
        // Skip finished matches from previous days/weeks so only actionable live & upcoming appear
        if (state === 'post') continue;

        const evMs = ev?.date ? new Date(ev.date).getTime() : nowMs;
        if (state === 'pre' && (evMs < nowMs - 4 * 3600_000 || evMs > maxFutureMs)) {
          continue;
        }
        events.push(ev);
      }
    }

    const leagueSpotlightBonus =
      league.priority <= 3 ? 6 : league.priority <= 6 ? 3 : 0;

    const matches: Match[] = [];
    for (const ev of events) {
      const comp = ev?.competitions?.[0];
      if (
        !comp ||
        !Array.isArray(comp.competitors) ||
        comp.competitors.length < 2
      ) {
        continue;
      }

      const homeComp =
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        comp.competitors.find((c: any) => c.homeAway === 'home') ??
        comp.competitors[0];
      const awayComp =
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        comp.competitors.find((c: any) => c.homeAway === 'away') ??
        comp.competitors[1];

      const homeTeam = parseTeam(homeComp, league.sport, standingsData.byTeamId);
      const awayTeam = parseTeam(awayComp, league.sport, standingsData.byTeamId);
      const rawOdds = extractEspnOdds(comp);

      const state = ev?.status?.type?.state;
      const status: Match['status'] =
        state === 'in' ? 'live' : state === 'post' ? 'finished' : 'upcoming';
      const statusDetail =
        ev?.status?.type?.shortDetail ?? ev?.status?.type?.description ?? '';

      const { odds, analysis } =
        league.sport === 'football'
          ? analyzeFootballMatch(
              homeTeam,
              awayTeam,
              rawOdds,
              standingsData.leagueAvgGoals
            )
          : analyzeBasketballMatch(homeTeam, awayTeam, rawOdds);

      analysis.spotlightScore = Math.min(
        99,
        analysis.spotlightScore + leagueSpotlightBonus
      );

      matches.push({
        id: `${league.id}-${ev.id}`,
        espnEventId: String(ev.id),
        espnSport: league.espnSport,
        espnSlug: league.espnSlug,
        leagueId: league.id,
        leagueName: league.name,
        leagueShortName: league.shortName,
        countryCode: league.countryCode,
        leaguePriority: league.priority,
        sport: league.sport,
        date: ev.date ?? new Date().toISOString(),
        status,
        statusDetail,
        homeTeam,
        awayTeam,
        homeScore:
          status !== 'upcoming'
            ? parseInt(homeComp?.score ?? '0', 10)
            : undefined,
        awayScore:
          status !== 'upcoming'
            ? parseInt(awayComp?.score ?? '0', 10)
            : undefined,
        odds,
        analysis,
      });
    }
    return matches;
  } catch {
    return [];
  }
}

function buildFallbackMatches(): Match[] {
  const now = new Date();
  const makeDate = (hoursAhead: number) =>
    new Date(now.getTime() + hoursAhead * 3600 * 1000).toISOString();

  const superLig = LEAGUES[0];
  const premierLig = LEAGUES[2];

  const samples: Array<{
    league: LeagueConfig;
    hoursAhead: number;
    home: TeamInfo;
    away: TeamInfo;
  }> = [
    {
      league: superLig,
      hoursAhead: 4,
      home: {
        id: 'gs',
        name: 'Galatasaray',
        shortName: 'Galatasaray',
        form: 'WWWDW',
        record: '13-2-1',
        winRate: 0.85,
        standing: {
          rank: 1,
          totalTeams: 19,
          points: 41,
          gamesPlayed: 16,
          wins: 13,
          draws: 2,
          losses: 1,
          goalsFor: 42,
          goalsAgainst: 14,
          goalDiff: 28,
          goalsForPerGame: 2.63,
          goalsAgainstPerGame: 0.88,
          ppg: 2.56,
          attackIndex: 185,
          defenseIndex: 161,
        },
      },
      away: {
        id: 'ts',
        name: 'Trabzonspor',
        shortName: 'Trabzonspor',
        form: 'WLWDL',
        record: '7-4-5',
        winRate: 0.52,
        standing: {
          rank: 8,
          totalTeams: 19,
          points: 25,
          gamesPlayed: 16,
          wins: 7,
          draws: 4,
          losses: 5,
          goalsFor: 24,
          goalsAgainst: 21,
          goalDiff: 3,
          goalsForPerGame: 1.5,
          goalsAgainstPerGame: 1.31,
          ppg: 1.56,
          attackIndex: 106,
          defenseIndex: 108,
        },
      },
    },
    {
      league: premierLig,
      hoursAhead: 6,
      home: {
        id: 'ars',
        name: 'Arsenal',
        shortName: 'Arsenal',
        form: 'WWDWW',
        record: '11-4-1',
        winRate: 0.77,
        standing: {
          rank: 1,
          totalTeams: 20,
          points: 37,
          gamesPlayed: 16,
          wins: 11,
          draws: 4,
          losses: 1,
          goalsFor: 28,
          goalsAgainst: 14,
          goalDiff: 14,
          goalsForPerGame: 1.75,
          goalsAgainstPerGame: 0.88,
          ppg: 2.31,
          attackIndex: 127,
          defenseIndex: 157,
        },
      },
      away: {
        id: 'che',
        name: 'Chelsea',
        shortName: 'Chelsea',
        form: 'WWLWD',
        record: '10-4-2',
        winRate: 0.71,
        standing: {
          rank: 3,
          totalTeams: 20,
          points: 34,
          gamesPlayed: 16,
          wins: 10,
          draws: 4,
          losses: 2,
          goalsFor: 33,
          goalsAgainst: 19,
          goalDiff: 14,
          goalsForPerGame: 2.06,
          goalsAgainstPerGame: 1.19,
          ppg: 2.13,
          attackIndex: 149,
          defenseIndex: 116,
        },
      },
    },
  ];

  return samples.map((s, idx) => {
    const { odds, analysis } = analyzeFootballMatch(s.home, s.away);
    return {
      id: `demo-${idx}`,
      leagueId: s.league.id,
      leagueName: s.league.name,
      leagueShortName: s.league.shortName,
      countryCode: s.league.countryCode,
      leaguePriority: s.league.priority,
      sport: s.league.sport,
      date: makeDate(s.hoursAhead),
      status: 'upcoming',
      statusDetail: 'Örnek Bülten',
      homeTeam: s.home,
      awayTeam: s.away,
      odds,
      analysis,
    };
  });
}

export async function fetchAllMatches(): Promise<{
  matches: Match[];
  source: 'live-espn' | 'fallback';
  fetchedAt: string;
}> {
  const dateKeys = getUpcomingDateKeys();
  const results = await Promise.allSettled(
    LEAGUES.map((league) => fetchLeagueMatches(league, dateKeys))
  );

  let matches: Match[] = [];
  for (const res of results) {
    if (res.status === 'fulfilled') {
      matches = matches.concat(res.value);
    }
  }

  const order = { live: 0, upcoming: 1, finished: 2 };
  matches.sort((a, b) => {
    if (order[a.status] !== order[b.status]) {
      return order[a.status] - order[b.status];
    }
    const timeDiff = new Date(a.date).getTime() - new Date(b.date).getTime();
    if (Math.abs(timeDiff) > 60_000) return timeDiff;
    return a.leaguePriority - b.leaguePriority;
  });

  if (matches.length === 0) {
    return {
      matches: buildFallbackMatches(),
      source: 'fallback',
      fetchedAt: new Date().toISOString(),
    };
  }

  return {
    matches,
    source: 'live-espn',
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Parse team's last 5 games from ESPN summary endpoint
 */
function parseRecentProfile(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  teamEntry: any,
  teamId: string,
  seasonPpg?: number
): TeamRecentProfile {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawEvents: any[] = Array.isArray(teamEntry?.events)
    ? teamEntry.events
    : [];
  const games: RecentGame[] = [];

  for (const ev of rawEvents.slice(0, 5)) {
    const isHome = String(ev.homeTeamId) === String(teamId);
    const hScore = parseInt(ev.homeTeamScore ?? '0', 10) || 0;
    const aScore = parseInt(ev.awayTeamScore ?? '0', 10) || 0;
    const gf = isHome ? hScore : aScore;
    const ga = isHome ? aScore : hScore;
    const resChar = (ev.gameResult || '').toUpperCase();
    const result: 'G' | 'B' | 'M' =
      resChar === 'W' || gf > ga
        ? 'G'
        : resChar === 'D' || gf === ga
        ? 'B'
        : 'M';

    games.push({
      date: ev.gameDate ?? '',
      opponent:
        ev.opponent?.displayName ?? ev.opponent?.shortDisplayName ?? 'Rakip',
      atVs: ev.atVs ?? (isHome ? 'vs' : '@'),
      score: `${hScore}-${aScore}`,
      goalsFor: gf,
      goalsAgainst: ga,
      result,
      competition: ev.competitionName ?? '',
    });
  }

  const n = games.length || 1;
  const totalGf = games.reduce((s, g) => s + g.goalsFor, 0);
  const totalGa = games.reduce((s, g) => s + g.goalsAgainst, 0);
  const over25Count = games.filter((g) => g.goalsFor + g.goalsAgainst >= 3).length;
  const bttsCount = games.filter((g) => g.goalsFor >= 1 && g.goalsAgainst >= 1).length;
  const csCount = games.filter((g) => g.goalsAgainst === 0).length;
  const pts = games.reduce(
    (s, g) => s + (g.result === 'G' ? 3 : g.result === 'B' ? 1 : 0),
    0
  );
  const recentPpg = games.length
    ? Math.round((pts / games.length) * 100) / 100
    : 1.3;

  let trend: TeamRecentProfile['trend'] = 'Stabil';
  if (seasonPpg !== undefined && games.length >= 3) {
    if (recentPpg - seasonPpg >= 0.35) trend = 'Yükselişte';
    else if (seasonPpg - recentPpg >= 0.35) trend = 'Düşüşte';
  } else if (recentPpg >= 2.0) {
    trend = 'Yükselişte';
  } else if (recentPpg <= 0.9) {
    trend = 'Düşüşte';
  }

  return {
    games,
    avgGoalsFor: games.length ? Math.round((totalGf / n) * 100) / 100 : 0,
    avgGoalsAgainst: games.length ? Math.round((totalGa / n) * 100) / 100 : 0,
    over25Rate: games.length ? Math.round((over25Count / n) * 100) : 0,
    bttsRate: games.length ? Math.round((bttsCount / n) * 100) : 0,
    cleanSheetRate: games.length ? Math.round((csCount / n) * 100) : 0,
    recentPpg,
    trend,
  };
}

function translateLeaderCategory(raw: string): string {
  const key = raw.toLowerCase();
  if (key.includes('goal')) return 'Gol Lideri';
  if (key.includes('assist')) return 'Asist Lideri';
  if (key.includes('point')) return 'Sayı Lideri';
  if (key.includes('rebound')) return 'Ribaund Lideri';
  if (key.includes('save')) return 'Kurtarış';
  if (key.includes('shot')) return 'Şut Lideri';
  return raw;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseLeaders(data: any): MatchLeaderItem[] {
  const results: MatchLeaderItem[] = [];
  const rawBlocks = Array.isArray(data?.leaders) ? data.leaders : [];

  for (const block of rawBlocks) {
    if (results.length >= 4) break;
    const teamName =
      block?.team?.shortDisplayName ??
      block?.team?.displayName ??
      block?.team?.abbreviation ??
      '';
    const categories = Array.isArray(block?.leaders) ? block.leaders : [];

    for (const cat of categories) {
      if (results.length >= 4) break;
      const catLabel = translateLeaderCategory(
        String(cat?.displayName ?? cat?.shortDisplayName ?? cat?.name ?? 'İstatistik')
      );
      const topEntry = Array.isArray(cat?.leaders) ? cat.leaders[0] : cat;
      const playerName =
        topEntry?.athlete?.displayName ??
        topEntry?.athlete?.shortName ??
        topEntry?.athlete?.fullName;
      const statValue =
        topEntry?.displayValue ??
        (topEntry?.value !== undefined ? String(topEntry.value) : '');

      if (playerName && statValue) {
        results.push({
          teamName: teamName || topEntry?.team?.shortDisplayName || 'Takım',
          category: catLabel,
          playerName: String(playerName),
          statValue: String(statValue),
        });
      }
    }
  }

  return results.slice(0, 4);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseNews(data: any): MatchNewsItem[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const candidates: any[] = [];
  if (Array.isArray(data?.news?.articles)) {
    candidates.push(...data.news.articles);
  }
  if (data?.article && typeof data.article === 'object') {
    candidates.push(data.article);
  }

  const seen = new Set<string>();
  const items: MatchNewsItem[] = [];

  for (const art of candidates) {
    if (items.length >= 4) break;
    const headline = typeof art?.headline === 'string' ? art.headline.trim() : '';
    if (!headline || seen.has(headline)) continue;
    seen.add(headline);

    const description =
      typeof art?.description === 'string' && art.description.trim()
        ? art.description.trim()
        : undefined;
    const url =
      art?.links?.web?.href ??
      art?.links?.web?.short?.href ??
      (typeof art?.url === 'string' ? art.url : undefined);
    const published =
      typeof art?.published === 'string'
        ? art.published
        : typeof art?.lastModified === 'string'
        ? art.lastModified
        : undefined;

    items.push({
      headline,
      description,
      url,
      published,
    });
  }

  return items;
}

/**
 * Fetch full Pro Match Detail (Last 5 real scores, H2H history, venue, attendance, leaders, news, sharp alerts)
 */
export async function fetchMatchDeepReport(params: {
  espnSport: 'soccer' | 'basketball';
  espnSlug: string;
  espnEventId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeName: string;
  awayName: string;
  homeSeasonPpg?: number;
  awaySeasonPpg?: number;
}): Promise<DeepMatchReport> {
  const url = `https://site.api.espn.com/apis/site/v2/sports/${params.espnSport}/${params.espnSlug}/summary?event=${params.espnEventId}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 300 },
      headers: { 'User-Agent': 'KuponAI/3.0' },
    });
    if (!res.ok) throw new Error('ESPN summary failed');
    const data = await res.json();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lastFiveArr: any[] = Array.isArray(data?.lastFiveGames)
      ? data.lastFiveGames
      : [];
    const homeEntry =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      lastFiveArr.find((x: any) => String(x?.team?.id) === String(params.homeTeamId)) ??
      lastFiveArr[0];
    const awayEntry =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      lastFiveArr.find((x: any) => String(x?.team?.id) === String(params.awayTeamId)) ??
      lastFiveArr[1];

    const homeRecent = parseRecentProfile(
      homeEntry,
      params.homeTeamId,
      params.homeSeasonPpg
    );
    const awayRecent = parseRecentProfile(
      awayEntry,
      params.awayTeamId,
      params.awaySeasonPpg
    );

    // Parse H2H (seasonseries)
    const series = data?.seasonseries?.[0];
    const h2hSummary =
      series?.summary ?? 'Yakın dönem kafa kafaya verisi sınırlı.';
    const h2hGames: H2HMatch[] = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const ev of (series?.events ?? []).slice(0, 5)) {
      const comps = ev?.competitions?.[0]?.competitors ?? ev?.competitors ?? [];
      if (comps.length >= 2) {
        const c0 = comps[0];
        const c1 = comps[1];
        const s0 = parseInt(c0?.score ?? '0', 10) || 0;
        const s1 = parseInt(c1?.score ?? '0', 10) || 0;
        const n0 = c0?.team?.shortDisplayName ?? c0?.team?.abbreviation ?? '';
        const n1 = c1?.team?.shortDisplayName ?? c1?.team?.abbreviation ?? '';
        h2hGames.push({
          date: ev.date ?? '',
          title: `${n0} - ${n1}`,
          score: `${s0}-${s1}`,
          totalGoals: s0 + s1,
          btts: s0 >= 1 && s1 >= 1,
        });
      }
    }

    const h2hAvgGoals =
      h2hGames.length > 0
        ? Math.round(
            (h2hGames.reduce((a, b) => a + b.totalGoals, 0) / h2hGames.length) *
              100
          ) / 100
        : undefined;
    const h2hOver25Rate =
      h2hGames.length > 0
        ? Math.round(
            (h2hGames.filter((g) => g.totalGoals >= 3).length / h2hGames.length) *
              100
          )
        : undefined;
    const h2hBttsRate =
      h2hGames.length > 0
        ? Math.round(
            (h2hGames.filter((g) => g.btts).length / h2hGames.length) * 100
          )
        : undefined;

    const leaders = parseLeaders(data);
    const news = parseNews(data);
    const rawAttendance = data?.gameInfo?.attendance;
    const attendance =
      typeof rawAttendance === 'number' && rawAttendance > 0
        ? rawAttendance
        : undefined;

    // Analytical Turkish sharp signals (no emojis)
    const sharpAlerts: string[] = [];
    const proVerdict: string[] = [];

    if (homeRecent.games.length >= 3 && awayRecent.games.length >= 3) {
      const combinedOver25 = Math.round(
        (homeRecent.over25Rate + awayRecent.over25Rate) / 2
      );
      const combinedBtts = Math.round(
        (homeRecent.bttsRate + awayRecent.bttsRate) / 2
      );

      if (combinedOver25 >= 70) {
        sharpAlerts.push(
          `Yüksek Gol Sinyali: İki takımın son 5 maçlık 2.5 Üst ortalaması %${combinedOver25} seviyesinde.`
        );
      } else if (combinedOver25 <= 30) {
        sharpAlerts.push(
          `Düşük Skor Sinyali: Son 5 maçlarda iki takımın 2.5 Üst oranı yalnızca %${combinedOver25}; 2.5 Alt profili güçlü.`
        );
      }

      if (combinedBtts >= 70) {
        sharpAlerts.push(
          `Karşılıklı Gol Trendi: İki ekibin son 5 maçında KG Var gerçekleşme oranı %${combinedBtts}.`
        );
      }

      if (homeRecent.trend === 'Yükselişte' && awayRecent.trend === 'Düşüşte') {
        sharpAlerts.push(
          `Zıt Momentum: ${params.homeName} son 5 maçta çıkışta (${homeRecent.recentPpg} p/m), ${params.awayName} düşüşte (${awayRecent.recentPpg} p/m).`
        );
      } else if (
        awayRecent.trend === 'Yükselişte' &&
        homeRecent.trend === 'Düşüşte'
      ) {
        sharpAlerts.push(
          `Deplasman Momentumu: ${params.awayName} son 5 maçta formda (${awayRecent.recentPpg} p/m), ev sahibi ${params.homeName} gerilemede (${homeRecent.recentPpg} p/m).`
        );
      }

      proVerdict.push(
        `${params.homeName} son 5 maçında maç başı ${homeRecent.avgGoalsFor} gol atıp ${homeRecent.avgGoalsAgainst} gol yedi (2.5 Üst: %${homeRecent.over25Rate}, KG Var: %${homeRecent.bttsRate}, Gol Yememe: %${homeRecent.cleanSheetRate}).`
      );
      proVerdict.push(
        `${params.awayName} son 5 maçında maç başı ${awayRecent.avgGoalsFor} gol atıp ${awayRecent.avgGoalsAgainst} gol yedi (2.5 Üst: %${awayRecent.over25Rate}, KG Var: %${awayRecent.bttsRate}, Gol Yememe: %${awayRecent.cleanSheetRate}).`
      );
    }

    if (h2hGames.length >= 2 && h2hAvgGoals !== undefined) {
      proVerdict.push(
        `Aralarındaki son ${h2hGames.length} maçta ortalama ${h2hAvgGoals} gol üretildi (2.5 Üst: %${h2hOver25Rate}, KG Var: %${h2hBttsRate}).`
      );
      if (h2hGames.length >= 3 && (h2hOver25Rate ?? 0) >= 75) {
        sharpAlerts.push(
          `H2H Gol Eğilimi: Aralarındaki son ${h2hGames.length} maçın %${h2hOver25Rate} oranında 2.5 Üst tamamlandı.`
        );
      }
    }

    if (proVerdict.length === 0) {
      proVerdict.push(
        'Bu eşleşme için detaylı son 5 maç verisi sınırlı; sezonluk Dixon-Coles gol projeksiyonu temel referans alınmalıdır.'
      );
    }

    return {
      venue: data?.gameInfo?.venue?.fullName,
      city: data?.gameInfo?.venue?.address?.city,
      attendance,
      homeRecent,
      awayRecent,
      h2hSummary,
      h2hGames,
      h2hAvgGoals,
      h2hOver25Rate,
      h2hBttsRate,
      leaders,
      news,
      proVerdict,
      sharpAlerts,
    };
  } catch {
    const empty: TeamRecentProfile = {
      games: [],
      avgGoalsFor: 0,
      avgGoalsAgainst: 0,
      over25Rate: 0,
      bttsRate: 0,
      cleanSheetRate: 0,
      recentPpg: 0,
      trend: 'Stabil',
    };
    return {
      homeRecent: empty,
      awayRecent: empty,
      h2hSummary: 'Detay verisi alınamadı.',
      h2hGames: [],
      leaders: [],
      news: [],
      proVerdict: [
        'Detaylı maç geçmişi şu an çekilemedi; sezonluk model verileri geçerlidir.',
      ],
      sharpAlerts: [],
    };
  } finally {
    clearTimeout(timer);
  }
}
