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
    flag: '🇹🇷',
    sport: 'football',
  },
  {
    id: 'eng.1',
    espnSport: 'soccer',
    espnSlug: 'eng.1',
    name: 'Premier League',
    shortName: 'Premier Lig',
    flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
    sport: 'football',
  },
  {
    id: 'uefa.champions',
    espnSport: 'soccer',
    espnSlug: 'uefa.champions',
    name: 'Şampiyonlar Ligi',
    shortName: 'UCL',
    flag: '🏆',
    sport: 'football',
  },
  {
    id: 'esp.1',
    espnSport: 'soccer',
    espnSlug: 'esp.1',
    name: 'La Liga',
    shortName: 'La Liga',
    flag: '🇪🇸',
    sport: 'football',
  },
  {
    id: 'ita.1',
    espnSport: 'soccer',
    espnSlug: 'ita.1',
    name: 'Serie A',
    shortName: 'Serie A',
    flag: '🇮🇹',
    sport: 'football',
  },
  {
    id: 'ger.1',
    espnSport: 'soccer',
    espnSlug: 'ger.1',
    name: 'Bundesliga',
    shortName: 'Bundesliga',
    flag: '🇩🇪',
    sport: 'football',
  },
  {
    id: 'fra.1',
    espnSport: 'soccer',
    espnSlug: 'fra.1',
    name: 'Ligue 1',
    shortName: 'Ligue 1',
    flag: '🇫🇷',
    sport: 'football',
  },
  {
    id: 'nba',
    espnSport: 'basketball',
    espnSlug: 'nba',
    name: 'NBA Basketbol',
    shortName: 'NBA',
    flag: '🏀',
    sport: 'basketball',
  },
];

function formatDateYYYYMMDD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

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
 * Fetch real league standings table (goals scored, conceded, rank, points)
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
      headers: { 'User-Agent': 'KuponAI/2.0' },
    });
    if (!res.ok) return { byTeamId, leagueAvgGoals: 1.38 };
    const data = await res.json();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const entries: any[] = data?.children?.[0]?.standings?.entries ?? [];
    const totalTeams = entries.length || 18;
    let totalGoals = 0;
    let totalGames = 0;

    for (const entry of entries) {
      const teamId = String(entry?.team?.id ?? '');
      if (!teamId) continue;

      const statMap = new Map<string, number>();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const st of entry?.stats ?? []) {
        const val = typeof st.value === 'number' ? st.value : parseFloat(st.displayValue);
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

      byTeamId.set(teamId, {
        rank,
        totalTeams,
        points,
        gamesPlayed: gp,
        wins,
        draws,
        losses,
        goalsFor: gf,
        goalsAgainst: ga,
        goalDiff: gf - ga,
        goalsForPerGame: gp > 0 ? gf / gp : 1.35,
        goalsAgainstPerGame: gp > 0 ? ga / gp : 1.35,
        ppg: gp > 0 ? points / gp : 1.3,
      });
    }

    const leagueAvgGoals =
      totalGames > 10 ? Math.max(1.05, Math.min(1.85, totalGoals / totalGames)) : 1.38;

    return { byTeamId, leagueAvgGoals };
  } catch {
    return { byTeamId, leagueAvgGoals: 1.38 };
  } finally {
    clearTimeout(timer);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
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

async function fetchLeagueMatches(
  league: LeagueConfig,
  dateRange: string
): Promise<Match[]> {
  const url = `https://site.api.espn.com/apis/site/v2/sports/${league.espnSport}/${league.espnSlug}/scoreboard?dates=${dateRange}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);

  try {
    const [sbRes, standingsData] = await Promise.all([
      fetch(url, {
        signal: controller.signal,
        next: { revalidate: 120 },
        headers: { 'User-Agent': 'KuponAI/2.0' },
      }),
      fetchLeagueStandings(league),
    ]);

    if (!sbRes.ok) return [];
    const data = await sbRes.json();
    const events = Array.isArray(data?.events) ? data.events : [];

    const matches: Match[] = [];
    for (const ev of events) {
      const comp = ev?.competitions?.[0];
      if (!comp || !Array.isArray(comp.competitors) || comp.competitors.length < 2)
        continue;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const homeComp =
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        comp.competitors.find((c: any) => c.homeAway === 'home') ??
        comp.competitors[0];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

      matches.push({
        id: `${league.id}-${ev.id}`,
        espnEventId: String(ev.id),
        espnSport: league.espnSport,
        espnSlug: league.espnSlug,
        leagueId: league.id,
        leagueName: league.name,
        leagueFlag: league.flag,
        sport: league.sport,
        date: ev.date ?? new Date().toISOString(),
        status,
        statusDetail,
        homeTeam,
        awayTeam,
        homeScore:
          status !== 'upcoming' ? parseInt(homeComp?.score ?? '0', 10) : undefined,
        awayScore:
          status !== 'upcoming' ? parseInt(awayComp?.score ?? '0', 10) : undefined,
        odds,
        analysis,
      });
    }
    return matches;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function buildFallbackMatches(): Match[] {
  const now = new Date();
  const makeDate = (hoursAhead: number) =>
    new Date(now.getTime() + hoursAhead * 3600 * 1000).toISOString();

  const samples: Array<{
    league: LeagueConfig;
    hoursAhead: number;
    home: TeamInfo;
    away: TeamInfo;
  }> = [
    {
      league: LEAGUES[0],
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
        },
      },
    },
    {
      league: LEAGUES[1],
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
      leagueFlag: s.league.flag,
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
  const start = new Date();
  const end = new Date(start.getTime() + 3 * 24 * 60 * 60 * 1000);
  const dateRange = `${formatDateYYYYMMDD(start)}-${formatDateYYYYMMDD(end)}`;

  const results = await Promise.allSettled(
    LEAGUES.map((league) => fetchLeagueMatches(league, dateRange))
  );

  let matches: Match[] = [];
  for (const res of results) {
    if (res.status === 'fulfilled') {
      matches = matches.concat(res.value);
    }
  }

  const order = { live: 0, upcoming: 1, finished: 2 };
  matches.sort((a, b) => {
    if (order[a.status] !== order[b.status])
      return order[a.status] - order[b.status];
    return new Date(a.date).getTime() - new Date(b.date).getTime();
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
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseRecentProfile(teamEntry: any, teamId: string, seasonPpg?: number): TeamRecentProfile {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawEvents: any[] = Array.isArray(teamEntry?.events) ? teamEntry.events : [];
  const games: RecentGame[] = [];

  for (const ev of rawEvents.slice(0, 5)) {
    const isHome = String(ev.homeTeamId) === String(teamId);
    const hScore = parseInt(ev.homeTeamScore ?? '0', 10) || 0;
    const aScore = parseInt(ev.awayTeamScore ?? '0', 10) || 0;
    const gf = isHome ? hScore : aScore;
    const ga = isHome ? aScore : hScore;
    const resChar = (ev.gameResult || '').toUpperCase();
    const result: 'G' | 'B' | 'M' =
      resChar === 'W' || gf > ga ? 'G' : resChar === 'D' || gf === ga ? 'B' : 'M';

    games.push({
      date: ev.gameDate ?? '',
      opponent: ev.opponent?.displayName ?? ev.opponent?.shortDisplayName ?? 'Rakip',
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
  const pts = games.reduce((s, g) => s + (g.result === 'G' ? 3 : g.result === 'B' ? 1 : 0), 0);
  const recentPpg = games.length ? Math.round((pts / games.length) * 100) / 100 : 1.3;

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

/**
 * Fetch full Pro Match Detail (Last 5 real scores, H2H history, venue, sharp alerts)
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
      headers: { 'User-Agent': 'KuponAI/2.0' },
    });
    if (!res.ok) throw new Error('ESPN summary failed');
    const data = await res.json();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lastFiveArr: any[] = Array.isArray(data?.lastFiveGames) ? data.lastFiveGames : [];
    const homeEntry =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      lastFiveArr.find((x: any) => String(x?.team?.id) === String(params.homeTeamId)) ??
      lastFiveArr[0];
    const awayEntry =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      lastFiveArr.find((x: any) => String(x?.team?.id) === String(params.awayTeamId)) ??
      lastFiveArr[1];

    const homeRecent = parseRecentProfile(homeEntry, params.homeTeamId, params.homeSeasonPpg);
    const awayRecent = parseRecentProfile(awayEntry, params.awayTeamId, params.awaySeasonPpg);

    // Parse H2H (seasonseries)
    const series = data?.seasonseries?.[0];
    const h2hSummary = series?.summary ?? 'Yakın dönem kafa kafaya verisi sınırlı.';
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
            (h2hGames.reduce((a, b) => a + b.totalGoals, 0) / h2hGames.length) * 100
          ) / 100
        : undefined;
    const h2hOver25Rate =
      h2hGames.length > 0
        ? Math.round(
            (h2hGames.filter((g) => g.totalGoals >= 3).length / h2hGames.length) * 100
          )
        : undefined;
    const h2hBttsRate =
      h2hGames.length > 0
        ? Math.round(
            (h2hGames.filter((g) => g.btts).length / h2hGames.length) * 100
          )
        : undefined;

    // Build Sharp Alerts & Pro Verdict from real numbers
    const sharpAlerts: string[] = [];
    const proVerdict: string[] = [];

    if (homeRecent.games.length >= 3 && awayRecent.games.length >= 3) {
      const combinedOver25 = Math.round((homeRecent.over25Rate + awayRecent.over25Rate) / 2);
      const combinedBtts = Math.round((homeRecent.bttsRate + awayRecent.bttsRate) / 2);

      if (combinedOver25 >= 70) {
        sharpAlerts.push(
          `🔥 Gol Yağmuru Sinyali: İki takımın son 5 maçlık 2.5 Üst ortalaması %${combinedOver25}!`
        );
      } else if (combinedOver25 <= 30) {
        sharpAlerts.push(
          `🧱 Kapalı Kutu Sinyali: Son 5 maçlarda iki takımın 2.5 Üst oranı sadece %${combinedOver25} — 2.5 Alt çok güçlü.`
        );
      }

      if (combinedBtts >= 70) {
        sharpAlerts.push(
          `🎯 KG Var Trendi: İki ekibin son 5 maçında karşılıklı gol oranı %${combinedBtts}.`
        );
      }

      if (homeRecent.trend === 'Yükselişte' && awayRecent.trend === 'Düşüşte') {
        sharpAlerts.push(
          `📈 Zıt Momentum: ${params.homeName} son 5 maçta çıkışta (${homeRecent.recentPpg} puan/maç), ${params.awayName} düşüşte (${awayRecent.recentPpg} puan/maç).`
        );
      } else if (awayRecent.trend === 'Yükselişte' && homeRecent.trend === 'Düşüşte') {
        sharpAlerts.push(
          `⚡ Sürpriz Momentum: ${params.awayName} son 5 maçta formda (${awayRecent.recentPpg} p/m), ev sahibi ${params.homeName} gerilemede (${homeRecent.recentPpg} p/m).`
        );
      }

      proVerdict.push(
        `${params.homeName} son 5 maçında maç başı ${homeRecent.avgGoalsFor} gol atıp ${homeRecent.avgGoalsAgainst} gol yedi (2.5 Üst: %${homeRecent.over25Rate}, KG Var: %${homeRecent.bttsRate}).`
      );
      proVerdict.push(
        `${params.awayName} son 5 maçında maç başı ${awayRecent.avgGoalsFor} gol atıp ${awayRecent.avgGoalsAgainst} gol yedi (2.5 Üst: %${awayRecent.over25Rate}, KG Var: %${awayRecent.bttsRate}).`
      );
    }

    if (h2hGames.length >= 2 && h2hAvgGoals !== undefined) {
      proVerdict.push(
        `Aralarındaki son ${h2hGames.length} maçta ortalama ${h2hAvgGoals} gol çıktı (2.5 Üst: %${h2hOver25Rate}, KG Var: %${h2hBttsRate}).`
      );
    }

    if (proVerdict.length === 0) {
      proVerdict.push(
        'Bu eşleşme için detaylı son 5 maç verisi sınırlı; sezonluk Dixon-Coles gol modeline göre hareket etmek daha güvenli.'
      );
    }

    return {
      venue: data?.gameInfo?.venue?.fullName,
      city: data?.gameInfo?.venue?.address?.city,
      homeRecent,
      awayRecent,
      h2hSummary,
      h2hGames,
      h2hAvgGoals,
      h2hOver25Rate,
      h2hBttsRate,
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
      proVerdict: ['Detaylı maç geçmişi şu an çekilemedi; sezonluk model verileri geçerlidir.'],
      sharpAlerts: [],
    };
  } finally {
    clearTimeout(timer);
  }
}
