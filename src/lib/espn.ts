import {
  analyzeBasketballMatch,
  analyzeFootballMatch,
  parseRecordWinRate,
} from './analysis';
import {
  CalibratedProjection,
  DeepMatchReport,
  H2HMatch,
  InjuryItem,
  LeagueConfig,
  Match,
  MatchLeaderItem,
  MatchNewsItem,
  MatchOdds,
  OddsMovement,
  RecentGame,
  SignalAttribution,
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
    id: 'eng.2',
    espnSport: 'soccer',
    espnSlug: 'eng.2',
    name: 'İngiltere Championship',
    shortName: 'Championship',
    countryCode: 'EN',
    sport: 'football',
    priority: 12,
  },
  {
    id: 'bel.1',
    espnSport: 'soccer',
    espnSlug: 'bel.1',
    name: 'Belçika Pro League',
    shortName: 'Belçika',
    countryCode: 'BE',
    sport: 'football',
    priority: 13,
  },
  {
    id: 'sco.1',
    espnSport: 'soccer',
    espnSlug: 'sco.1',
    name: 'İskoçya Premiership',
    shortName: 'İskoçya',
    countryCode: 'SC',
    sport: 'football',
    priority: 14,
  },
  {
    id: 'ita.2',
    espnSport: 'soccer',
    espnSlug: 'ita.2',
    name: 'İtalya Serie B',
    shortName: 'Serie B',
    countryCode: 'IT',
    sport: 'football',
    priority: 15,
  },
  {
    id: 'esp.2',
    espnSport: 'soccer',
    espnSlug: 'esp.2',
    name: 'İspanya LaLiga 2',
    shortName: 'LaLiga 2',
    countryCode: 'ES',
    sport: 'football',
    priority: 16,
  },
  {
    id: 'ger.2',
    espnSport: 'soccer',
    espnSlug: 'ger.2',
    name: 'Almanya 2. Bundesliga',
    shortName: '2. Bundesliga',
    countryCode: 'DE',
    sport: 'football',
    priority: 17,
  },
  {
    id: 'eng.3',
    espnSport: 'soccer',
    espnSlug: 'eng.3',
    name: 'İngiltere League One',
    shortName: 'League One',
    countryCode: 'EN',
    sport: 'football',
    priority: 18,
  },
  {
    id: 'aus.1',
    espnSport: 'soccer',
    espnSlug: 'aus.1',
    name: 'Avustralya A-League',
    shortName: 'A-League',
    countryCode: 'AU',
    sport: 'football',
    priority: 19,
  },
  {
    id: 'tur.2',
    espnSport: 'soccer',
    espnSlug: 'tur.2',
    name: 'TFF 1. Lig',
    shortName: '1. Lig',
    countryCode: 'TR',
    sport: 'football',
    priority: 20,
  },
  {
    id: 'nba',
    espnSport: 'basketball',
    espnSlug: 'nba',
    name: 'NBA Basketbol',
    shortName: 'NBA',
    countryCode: 'US',
    sport: 'basketball',
    priority: 21,
  },
];

function moneylineToDecimal(
  ml: number | string | undefined
): number | undefined {
  if (ml === undefined || ml === null || ml === '') return undefined;
  if (typeof ml === 'string') {
    const cleaned = ml.trim().toUpperCase();
    if (cleaned === 'EVEN' || cleaned === 'EV' || cleaned === 'PK') return 2.0;
    const parsed = parseFloat(cleaned);
    if (isNaN(parsed) || parsed === 0) return undefined;
    const dec = parsed > 0 ? 1 + parsed / 100 : 1 + 100 / Math.abs(parsed);
    return Math.max(1.03, Math.round(dec * 100) / 100);
  }
  if (isNaN(ml) || ml === 0) return undefined;
  const dec = ml > 0 ? 1 + ml / 100 : 1 + 100 / Math.abs(ml);
  return Math.max(1.03, Math.round(dec * 100) / 100);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractEspnOdds(comp: any, sport: 'football' | 'basketball'): Partial<MatchOdds> {
  const oddsObj = comp?.odds?.[0];
  if (!oddsObj) return {};

  let home = moneylineToDecimal(
    oddsObj?.moneyline?.home?.close?.odds ??
      oddsObj?.moneyline?.home?.open?.odds ??
      oddsObj?.homeTeamOdds?.moneyLine
  );
  let away = moneylineToDecimal(
    oddsObj?.moneyline?.away?.close?.odds ??
      oddsObj?.moneyline?.away?.open?.odds ??
      oddsObj?.awayTeamOdds?.moneyLine
  );
  const draw = moneylineToDecimal(
    oddsObj?.moneyline?.draw?.close?.odds ??
      oddsObj?.moneyline?.draw?.open?.odds ??
      oddsObj?.drawOdds?.moneyLine
  );

  // For NBA, if moneyline isn't listed but spread is (e.g. HOU -16.5), derive accurate market odds from spread
  if (
    sport === 'basketball' &&
    (!home || !away) &&
    typeof oddsObj?.spread === 'number' &&
    !isNaN(oddsObj.spread)
  ) {
    // Negative spread = home is favorite by |spread| points
    const homeImplied = 1 / (1 + Math.exp(oddsObj.spread / 6.2));
    const clampedH = Math.max(0.06, Math.min(0.94, homeImplied));
    home = home ?? Math.max(1.03, Math.round((1 / (clampedH * 1.045)) * 100) / 100);
    away = away ?? Math.max(1.03, Math.round((1 / ((1 - clampedH) * 1.045)) * 100) / 100);
  }

  const overUnder =
    typeof oddsObj?.overUnder === 'number' ? oddsObj.overUnder : undefined;

  let over25: number | undefined;
  let under25: number | undefined;
  const overLine = String(oddsObj?.total?.over?.close?.line ?? '').toLowerCase();
  if (sport === 'football' && (overLine === 'o2.5' || overUnder === 2.5)) {
    over25 = moneylineToDecimal(oddsObj?.total?.over?.close?.odds);
    under25 = moneylineToDecimal(oddsObj?.total?.under?.close?.odds);
  }

  // Opening vs Current Line Movement ("Oranı Düşen Maçlar")
  const movements: OddsMovement[] = [];
  const checkMove = (
    market: string,
    openRaw: number | string | undefined,
    closeRaw: number | string | undefined
  ) => {
    const o = moneylineToDecimal(openRaw);
    const c = moneylineToDecimal(closeRaw);
    if (o && c && o > 1.05 && c > 1.03 && Math.abs(o - c) >= 0.04) {
      const dropPct = Math.round(((o - c) / o) * 1000) / 10;
      movements.push({ market, openOdds: o, currentOdds: c, dropPct });
    }
  };

  checkMove(
    'MS 1',
    oddsObj?.moneyline?.home?.open?.odds,
    oddsObj?.moneyline?.home?.close?.odds
  );
  checkMove(
    'MS 2',
    oddsObj?.moneyline?.away?.open?.odds,
    oddsObj?.moneyline?.away?.close?.odds
  );
  if (sport === 'football') {
    checkMove(
      'MS X',
      oddsObj?.moneyline?.draw?.open?.odds,
      oddsObj?.moneyline?.draw?.close?.odds
    );
    const openOverLine = String(oddsObj?.total?.over?.open?.line ?? '').toLowerCase();
    if (overLine === 'o2.5' && openOverLine === 'o2.5') {
      checkMove(
        '2.5 Üst',
        oddsObj?.total?.over?.open?.odds,
        oddsObj?.total?.over?.close?.odds
      );
    }
  }

  const drops = movements.filter((m) => m.dropPct >= 3.5).sort((a, b) => b.dropPct - a.dropPct);
  const biggestDrop = drops[0];

  return {
    home,
    away,
    draw,
    over25,
    under25,
    totalLine: overUnder,
    ...(movements.length > 0 ? { movements } : {}),
    ...(biggestDrop ? { biggestDrop } : {}),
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
      cache: 'no-store',
      headers: { 'User-Agent': 'SahaIddaa/4.1' },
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

        const st = ev?.status?.type;
        const state = st?.state;
        const shortDetail = String(st?.shortDetail ?? '').toUpperCase();
        const isCompleted =
          st?.completed === true ||
          state === 'post' ||
          shortDetail === 'FT' ||
          shortDetail === 'AET' ||
          shortDetail === 'PEN' ||
          shortDetail.startsWith('FINAL');

        // Skip finished matches so they NEVER linger in the active bulletin or show as LIVE
        if (isCompleted) continue;

        const evMs = ev?.date ? new Date(ev.date).getTime() : nowMs;
        // Safety guard: if ESPN still flags 'in' long after a match could possibly be running, skip it
        const maxRunMs =
          league.sport === 'basketball' ? 4.5 * 3600_000 : 3.2 * 3600_000;
        if (state === 'in' && nowMs - evMs > maxRunMs) continue;

        if (state === 'pre' && (evMs < nowMs - 3 * 3600_000 || evMs > maxFutureMs)) {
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
      const rawOdds = extractEspnOdds(comp, league.sport);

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

function computeRestDays(
  recentGames: RecentGame[],
  matchDateIso?: string
): number | undefined {
  if (!recentGames.length) return undefined;
  const targetMs = matchDateIso ? new Date(matchDateIso).getTime() : Date.now();
  if (Number.isNaN(targetMs)) return undefined;

  let mostRecentMs = 0;
  for (const g of recentGames) {
    if (!g.date) continue;
    const ms = new Date(g.date).getTime();
    if (!Number.isNaN(ms) && ms < targetMs - 6 * 3600_000 && ms > mostRecentMs) {
      mostRecentMs = ms;
    }
  }
  if (!mostRecentMs) return undefined;
  const diffDays = Math.round((targetMs - mostRecentMs) / 86_400_000);
  return diffDays >= 0 && diffDays <= 45 ? diffDays : undefined;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseInjuries(data: any): InjuryItem[] {
  const items: InjuryItem[] = [];
  const rawList = Array.isArray(data?.injuries) ? data.injuries : [];
  for (const teamBlock of rawList) {
    const teamName =
      teamBlock?.team?.shortDisplayName ??
      teamBlock?.team?.displayName ??
      teamBlock?.team?.abbreviation ??
      'Takım';
    const injList = Array.isArray(teamBlock?.injuries) ? teamBlock.injuries : [];
    for (const inj of injList) {
      const playerName =
        inj?.athlete?.displayName ?? inj?.athlete?.shortName ?? '';
      if (!playerName) continue;
      items.push({
        teamName,
        playerName,
        position: inj?.athlete?.position?.abbreviation,
        status: inj?.status ?? 'Belirsiz',
        detail: inj?.shortComment ?? inj?.longComment ?? inj?.type?.description,
      });
      if (items.length >= 14) return items;
    }
  }
  return items;
}

function factorialSmall(n: number): number {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function poissonSmall(lambda: number, k: number): number {
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / factorialSmall(k);
}

function buildCalibratedProjection(args: {
  sport: 'soccer' | 'basketball';
  homeName: string;
  awayName: string;
  baseHomeXg?: number;
  baseAwayXg?: number;
  baseHomeWinProb?: number;
  baseDrawProb?: number;
  baseAwayWinProb?: number;
  homeRecent: TeamRecentProfile;
  awayRecent: TeamRecentProfile;
  h2hAvgGoals?: number;
  h2hGamesCount: number;
  homeRestDays?: number;
  awayRestDays?: number;
  injuries: InjuryItem[];
}): CalibratedProjection | undefined {
  const signals: SignalAttribution[] = [];

  if (args.sport === 'soccer') {
    const baseH = args.baseHomeXg ?? 1.45;
    const baseA = args.baseAwayXg ?? 1.15;
    let calH = baseH;
    let calA = baseA;

    // 1) Recent 5-game goal momentum blend (30% weight)
    if (args.homeRecent.games.length >= 3 && args.awayRecent.games.length >= 3) {
      const recentExpH = (args.homeRecent.avgGoalsFor + args.awayRecent.avgGoalsAgainst) / 2;
      const recentExpA = (args.awayRecent.avgGoalsFor + args.homeRecent.avgGoalsAgainst) / 2;
      const deltaH = (recentExpH - baseH) * 0.3;
      const deltaA = (recentExpA - baseA) * 0.3;
      calH += deltaH;
      calA += deltaA;

      const totalDelta = deltaH + deltaA;
      signals.push({
        label: 'Son 5 Maç Gol İvmesi',
        impact: `${totalDelta >= 0 ? '+' : ''}${totalDelta.toFixed(2)} xG`,
        direction:
          totalDelta >= 0.12 ? 'over' : totalDelta <= -0.12 ? 'under' : 'neutral',
        detail: `${args.homeName} son 5 maçta ${args.homeRecent.avgGoalsFor} at/${args.homeRecent.avgGoalsAgainst} ye • ${args.awayName} ${args.awayRecent.avgGoalsFor} at/${args.awayRecent.avgGoalsAgainst} ye.`,
      });
    }

    // 2) H2H goal pace blend (12% weight)
    if (args.h2hGamesCount >= 2 && typeof args.h2hAvgGoals === 'number') {
      const curTotal = calH + calA;
      const h2hShift = (args.h2hAvgGoals - curTotal) * 0.14;
      const ratioH = calH / (curTotal || 1);
      calH += h2hShift * ratioH;
      calA += h2hShift * (1 - ratioH);
      signals.push({
        label: 'H2H Tempo Etkisi',
        impact: `${h2hShift >= 0 ? '+' : ''}${h2hShift.toFixed(2)} xG`,
        direction:
          h2hShift >= 0.08 ? 'over' : h2hShift <= -0.08 ? 'under' : 'neutral',
        detail: `Aralarındaki son ${args.h2hGamesCount} maçın gol ortalaması ${args.h2hAvgGoals.toFixed(2)} (sezon projeksiyonu ${curTotal.toFixed(2)}).`,
      });
    }

    // 3) Rest Days / Fatigue Factor
    if (
      typeof args.homeRestDays === 'number' &&
      typeof args.awayRestDays === 'number'
    ) {
      const restDiff = args.homeRestDays - args.awayRestDays;
      if (Math.abs(restDiff) >= 2) {
        const shift = Math.max(-0.14, Math.min(0.14, restDiff * 0.03));
        calH += shift;
        calA -= shift * 0.6;
        signals.push({
          label: 'Dinlenme & Yorgunluk',
          impact: `${restDiff > 0 ? args.homeName : args.awayName} +${Math.abs(restDiff)}g`,
          direction: restDiff > 0 ? 'home' : 'away',
          detail: `${args.homeName} ${args.homeRestDays} gün, ${args.awayName} ${args.awayRestDays} gün dinlendi.`,
        });
      } else {
        signals.push({
          label: 'Dinlenme Dengesi',
          impact: `${args.homeRestDays}g / ${args.awayRestDays}g`,
          direction: 'neutral',
          detail: 'İki takım da benzer dinlenme süresiyle maça çıkıyor; fiziksel yıpranma farkı minimal.',
        });
      }
    }

    calH = Math.max(0.35, Math.min(3.5, Math.round(calH * 100) / 100));
    calA = Math.max(0.3, Math.min(3.1, Math.round(calA * 100) / 100));

    // Recompute Poisson probs on calibrated xG
    let hWin = 0;
    let draw = 0;
    let aWin = 0;
    let o25 = 0;
    let btts = 0;
    for (let h = 0; h <= 6; h++) {
      for (let a = 0; a <= 6; a++) {
        const p = poissonSmall(calH, h) * poissonSmall(calA, a);
        if (h > a) hWin += p;
        else if (h === a) draw += p;
        else aWin += p;
        if (h + a >= 3) o25 += p;
        if (h >= 1 && a >= 1) btts += p;
      }
    }
    const tot = hWin + draw + aWin || 1;
    const homeWinProb = Math.round((hWin / tot) * 100);
    const drawProb = Math.round((draw / tot) * 100);
    const awayWinProb = Math.max(1, 100 - homeWinProb - drawProb);
    const over25Prob = Math.round(o25 * 100);
    const bttsProb = Math.round(btts * 100);

    const bestOptions = [
      { m: 'MS 1', p: homeWinProb },
      { m: 'MS 2', p: awayWinProb },
      { m: '2.5 Üst', p: over25Prob },
      { m: '2.5 Alt', p: 100 - over25Prob },
      { m: 'KG Var', p: bttsProb },
    ].sort((a, b) => b.p - a.p);

    return {
      homeXg: calH,
      awayXg: calA,
      homeWinProb,
      drawProb,
      awayWinProb,
      over25Prob,
      bttsProb,
      recommendedMarket: `${bestOptions[0].m} (%${bestOptions[0].p})`,
      signals,
    };
  }

  // Basketball calibration (Rest days + NBA Injury report)
  let hProb = args.baseHomeWinProb ?? 55;
  if (
    typeof args.homeRestDays === 'number' &&
    typeof args.awayRestDays === 'number'
  ) {
    const restDiff = args.homeRestDays - args.awayRestDays;
    if (args.awayRestDays <= 1 && args.homeRestDays >= 2) {
      hProb += 5;
      signals.push({
        label: 'NBA Back-to-Back Yorgunluğu',
        impact: `${args.homeName} +%5`,
        direction: 'home',
        detail: `${args.awayName} üst üste gün (back-to-back) maçına çıkıyor.`,
      });
    } else if (args.homeRestDays <= 1 && args.awayRestDays >= 2) {
      hProb -= 5;
      signals.push({
        label: 'NBA Back-to-Back Yorgunluğu',
        impact: `${args.awayName} +%5`,
        direction: 'away',
        detail: `${args.homeName} üst üste gün (back-to-back) maçına çıkıyor.`,
      });
    } else if (Math.abs(restDiff) >= 2) {
      const shift = Math.max(-4, Math.min(4, restDiff * 1.5));
      hProb += shift;
      signals.push({
        label: 'Dinlenme Avantajı',
        impact: `${restDiff > 0 ? args.homeName : args.awayName} +${Math.abs(Math.round(shift))}%`,
        direction: restDiff > 0 ? 'home' : 'away',
        detail: `${args.homeName} ${args.homeRestDays}g vs ${args.awayName} ${args.awayRestDays}g dinlenme.`,
      });
    }
  }

  const homeOut = args.injuries.filter(
    (i) =>
      i.teamName.toLowerCase().includes(args.homeName.toLowerCase().slice(0, 4)) &&
      i.status.toLowerCase() === 'out'
  ).length;
  const awayOut = args.injuries.filter(
    (i) =>
      i.teamName.toLowerCase().includes(args.awayName.toLowerCase().slice(0, 4)) &&
      i.status.toLowerCase() === 'out'
  ).length;
  if (homeOut > 0 || awayOut > 0) {
    const injShift = Math.max(-8, Math.min(8, (awayOut - homeOut) * 2.5));
    hProb += injShift;
    signals.push({
      label: 'Canlı Sakatlık Etkisi',
      impact:
        injShift === 0
          ? 'Dengeli'
          : `${injShift > 0 ? args.homeName : args.awayName} +${Math.abs(Math.round(injShift))}%`,
      direction: injShift > 0 ? 'home' : injShift < 0 ? 'away' : 'neutral',
      detail: `Kesin eksik (Out): ${args.homeName} ${homeOut} oyuncu • ${args.awayName} ${awayOut} oyuncu.`,
    });
  }

  const finalH = Math.max(15, Math.min(88, Math.round(hProb)));
  const finalA = 100 - finalH;
  return {
    homeWinProb: finalH,
    drawProb: 0,
    awayWinProb: finalA,
    recommendedMarket:
      finalH >= finalA ? `MS 1 (%${finalH})` : `MS 2 (%${finalA})`,
    signals,
  };
}

/**
 * Fetch full Pro Match Detail (Last 5 real scores, H2H, rest days, injuries, Bayesian calibration)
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
  matchDate?: string;
  baseHomeXg?: number;
  baseAwayXg?: number;
  baseHomeWinProb?: number;
  baseDrawProb?: number;
  baseAwayWinProb?: number;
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
    const injuries = parseInjuries(data);
    const homeRestDays = computeRestDays(homeRecent.games, params.matchDate);
    const awayRestDays = computeRestDays(awayRecent.games, params.matchDate);
    const rawAttendance = data?.gameInfo?.attendance;
    const attendance =
      typeof rawAttendance === 'number' && rawAttendance > 0
        ? rawAttendance
        : undefined;

    const calibrated = buildCalibratedProjection({
      sport: params.espnSport,
      homeName: params.homeName,
      awayName: params.awayName,
      baseHomeXg: params.baseHomeXg,
      baseAwayXg: params.baseAwayXg,
      baseHomeWinProb: params.baseHomeWinProb,
      baseDrawProb: params.baseDrawProb,
      baseAwayWinProb: params.baseAwayWinProb,
      homeRecent,
      awayRecent,
      h2hAvgGoals,
      h2hGamesCount: h2hGames.length,
      homeRestDays,
      awayRestDays,
      injuries,
    });

    // Analytical Turkish sharp signals (no emojis)
    const sharpAlerts: string[] = [];
    const proVerdict: string[] = [];

    if (
      typeof homeRestDays === 'number' &&
      typeof awayRestDays === 'number' &&
      Math.abs(homeRestDays - awayRestDays) >= 2
    ) {
      sharpAlerts.push(
        `Dinlenme Farkı: ${params.homeName} ${homeRestDays} gün, ${params.awayName} ${awayRestDays} gün dinlendi.`
      );
    }
    if (injuries.length >= 3) {
      sharpAlerts.push(
        `Sakatlık Raporu: Maçta toplam ${injuries.length} oyuncu sakat/şüpheli listesinde — kadro kontrolü kritik.`
      );
    }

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
      homeRestDays,
      awayRestDays,
      homeRecent,
      awayRecent,
      h2hSummary,
      h2hGames,
      h2hAvgGoals,
      h2hOver25Rate,
      h2hBttsRate,
      leaders,
      news,
      injuries,
      calibrated,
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
      injuries: [],
      proVerdict: [
        'Detaylı maç geçmişi şu an çekilemedi; sezonluk model verileri geçerlidir.',
      ],
      sharpAlerts: [],
    };
  } finally {
    clearTimeout(timer);
  }
}
