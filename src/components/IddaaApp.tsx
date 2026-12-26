'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  BarChart3,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Crosshair,
  KeyRound,
  LayoutList,
  Radar,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Trophy,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { analyzeCoupon } from '@/lib/analysis';
import {
  AIPick,
  CouponSelection,
  Match,
  SavedCoupon,
  SportType,
} from '@/lib/types';
import CouponStudio from './CouponStudio';
import MatchCenterModal from './MatchCenterModal';
import MatchRow from './MatchRow';

export interface IddaaAppProps {
  initialMatches: Match[];
  initialSource: 'live-espn' | 'fallback';
  initialFetchedAt: string;
}

type MainView = 'bulletin' | 'scanner' | 'spotlight' | 'bankroll';
type DateFilter = 'all' | 'live' | 'today' | 'tomorrow' | 'plus2';
type SportFilter = 'all' | SportType;
type SharpFilter = 'all' | 'banko' | 'over25' | 'btts' | 'pro';
type ScannerCategory = 'all' | 'banko' | 'over25' | 'btts' | 'surprise';
type ScannerSort = 'probability' | 'xg' | 'odds' | 'kelly';

const COUPONS_STORAGE_KEY = 'kuponpro_saved_coupons_v2';
const API_KEY_STORAGE_KEY = 'kuponpro_gemini_api_key';

function getDayDiffFromToday(isoDate: string): number | null {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startTarget - startToday) / 86_400_000);
}

function deriveConfidence(prob: number): AIPick['confidence'] {
  if (prob >= 64) return 'Banko';
  if (prob >= 55) return 'Güçlü';
  if (prob >= 45) return 'Değerli';
  return 'Sürpriz';
}

function parseFormDots(form: string): Array<'W' | 'D' | 'L'> {
  if (!form) return [];
  return form
    .toUpperCase()
    .replace(/[^WDLGBM]/g, '')
    .slice(-5)
    .split('')
    .map((ch) => {
      if (ch === 'W' || ch === 'G') return 'W';
      if (ch === 'D' || ch === 'B') return 'D';
      return 'L';
    });
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
}

function formatMastheadDate(iso: string): string {
  const d = new Date(iso);
  const target = Number.isNaN(d.getTime()) ? new Date() : d;
  return target
    .toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      weekday: 'long',
    })
    .toLocaleUpperCase('tr-TR');
}

function formatExplicitMatchTime(match: Match): string {
  if (match.status === 'live') {
    const clean = match.statusDetail
      .replace(/canlı/i, '')
      .replace(/live/i, '')
      .trim();
    return `CANLI ${clean || "45'"}`;
  }
  const d = new Date(match.date);
  if (Number.isNaN(d.getTime())) return match.statusDetail || '--:--';

  const diff = getDayDiffFromToday(match.date);
  const time = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  let dayStr: string;
  if (diff === 0) dayStr = 'Bugün';
  else if (diff === 1) dayStr = 'Yarın';
  else if (diff === -1) dayStr = 'Dün';
  else dayStr = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

  return match.status === 'finished' ? `MS • ${dayStr}` : `${dayStr} ${time}`;
}

function formatCouponDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function BankrollCurveChart({ coupons }: { coupons: SavedCoupon[] }) {
  const settled = useMemo(() => {
    return [...coupons]
      .filter((c) => c.status === 'tuttu' || c.status === 'yattı')
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
  }, [coupons]);

  const points = useMemo(() => {
    const arr: Array<{ label: string; profit: number; delta: number }> = [
      { label: 'Başlangıç', profit: 0, delta: 0 },
    ];
    let running = 0;
    for (const c of settled) {
      const delta =
        c.status === 'tuttu' ? c.stake * c.totalOdds - c.stake : -c.stake;
      running = Math.round((running + delta) * 100) / 100;
      arr.push({
        label: c.name,
        profit: running,
        delta: Math.round(delta * 100) / 100,
      });
    }
    return arr;
  }, [settled]);

  if (settled.length === 0) {
    return (
      <div className="flex h-44 flex-col items-center justify-center rounded-[2px] border border-dashed border-[#141614]/35 bg-[#FCFBF7] px-4 text-center">
        <TrendingUp className="h-5 w-5 text-[#767C74]" />
        <div className="mt-2 font-serif text-sm font-bold text-[#141614]">
          Kasa Eğrisi İçin Sonuçlanmış Kupon Yok
        </div>
        <p className="mt-1 max-w-sm text-[11.5px] text-[#4A504A]">
          Kaydettiğin kuponları &quot;Tuttu&quot; veya &quot;Yattı&quot; olarak işaretlediğinde kümülatif net kâr grafiği otomatik oluşur.
        </p>
      </div>
    );
  }

  const width = 680;
  const height = 180;
  const padX = 48;
  const padY = 20;

  const values = points.map((p) => p.profit);
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(0, ...values);
  const range = Math.max(maxVal - minVal, 100);

  const getX = (idx: number) => {
    if (points.length <= 1) return padX;
    return padX + (idx / (points.length - 1)) * (width - padX * 2);
  };
  const getY = (val: number) => {
    const ratio = (val - minVal) / range;
    return height - padY - ratio * (height - padY * 2);
  };

  const zeroY = getY(0);
  const lastProfit = points[points.length - 1].profit;
  const strokeColor = lastProfit >= 0 ? '#0F4C3A' : '#C8321E';

  const polylinePts = points
    .map((p, i) => `${getX(i).toFixed(1)},${getY(p.profit).toFixed(1)}`)
    .join(' ');

  const areaPath = [
    `M ${getX(0).toFixed(1)} ${zeroY.toFixed(1)}`,
    ...points.map(
      (p, i) => `L ${getX(i).toFixed(1)} ${getY(p.profit).toFixed(1)}`
    ),
    `L ${getX(points.length - 1).toFixed(1)} ${zeroY.toFixed(1)}`,
    'Z',
  ].join(' ');

  return (
    <div className="rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] p-4 shadow-[2px_2px_0_#141614]">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-serif text-sm font-bold text-[#141614]">
          Kümülatif Kasa Eğrisi (Net Kâr / Zarar)
        </span>
        <span
          className={`font-mono text-xs font-bold tabular-nums ${
            lastProfit >= 0 ? 'text-[#0F4C3A]' : 'text-[#C8321E]'
          }`}
        >
          {lastProfit >= 0 ? '+' : ''}
          {lastProfit.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} TL
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-44 w-full overflow-visible"
        role="img"
        aria-label="Kasa kâr zarar eğrisi"
      >
        {/* Horizontal reference lines */}
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="#D4CCBC"
          strokeDasharray="3 3"
        />
        <line
          x1={padX}
          y1={zeroY}
          x2={width - padX}
          y2={zeroY}
          stroke="#141614"
          strokeOpacity="0.4"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#D4CCBC"
          strokeDasharray="3 3"
        />

        {/* Axis Labels */}
        <text
          x={padX - 6}
          y={padY + 4}
          textAnchor="end"
          fill="#767C74"
          fontSize="10"
          fontFamily="var(--font-mono-data), monospace"
        >
          {Math.round(maxVal)}
        </text>
        <text
          x={padX - 6}
          y={zeroY + 3}
          textAnchor="end"
          fill="#141614"
          fontSize="10"
          fontWeight="600"
          fontFamily="var(--font-mono-data), monospace"
        >
          0
        </text>
        <text
          x={padX - 6}
          y={height - padY + 4}
          textAnchor="end"
          fill="#767C74"
          fontSize="10"
          fontFamily="var(--font-mono-data), monospace"
        >
          {Math.round(minVal)}
        </text>

        {/* Area */}
        <path d={areaPath} fill={strokeColor} fillOpacity="0.12" />

        {/* Line */}
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polylinePts}
        />

        {/* Points */}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={getX(i)}
            cy={getY(p.profit)}
            r={i === points.length - 1 ? 4.2 : 3}
            fill={p.delta < 0 ? '#C8321E' : strokeColor}
            stroke="#FCFBF7"
            strokeWidth="1.5"
          >
            <title>
              {p.label}: {p.profit >= 0 ? '+' : ''}
              {p.profit} TL
            </title>
          </circle>
        ))}
      </svg>
    </div>
  );
}

export default function IddaaApp({
  initialMatches,
  initialSource,
  initialFetchedAt,
}: IddaaAppProps) {
  const [matches, setMatches] = useState<Match[]>(initialMatches);
  const [source, setSource] = useState<'live-espn' | 'fallback'>(initialSource);
  const [fetchedAt, setFetchedAt] = useState<string>(initialFetchedAt);
  const [refreshing, setRefreshing] = useState(false);

  // Navigation & Global Filters
  const [activeView, setActiveView] = useState<MainView>('bulletin');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [sportFilter, setSportFilter] = useState<SportFilter>('all');
  const [sharpFilter, setSharpFilter] = useState<SharpFilter>('all');
  const [leagueFilter, setLeagueFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [collapsedLeagues, setCollapsedLeagues] = useState<Record<string, boolean>>({});

  // Opportunity Scanner state
  const [scannerCategory, setScannerCategory] = useState<ScannerCategory>('all');
  const [scannerSort, setScannerSort] = useState<ScannerSort>('probability');
  const [scannerDesc, setScannerDesc] = useState<boolean>(true);

  // Coupon Studio state
  const [selections, setSelections] = useState<CouponSelection[]>([]);
  const [stake, setStake] = useState<number>(100);

  // Modals & Settings
  const [activeMatch, setActiveMatch] = useState<Match | null>(null);
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState<boolean>(false);
  const [apiKey, setApiKey] = useState<string>('');
  const [apiKeyDraft, setApiKeyDraft] = useState<string>('');

  // Bankroll Ledger state
  const [savedCoupons, setSavedCoupons] = useState<SavedCoupon[]>([]);
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState<
    'all' | SavedCoupon['status']
  >('all');
  const [ledgerAuthorFilter, setLedgerAuthorFilter] = useState<string>('all');
  const [copiedCouponId, setCopiedCouponId] = useState<string | null>(null);

  // Hydrate localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const storedKey = window.localStorage.getItem(API_KEY_STORAGE_KEY);
        if (storedKey) {
          setApiKey(storedKey);
          setApiKeyDraft(storedKey);
        }
        const rawCoupons = window.localStorage.getItem(COUPONS_STORAGE_KEY);
        if (rawCoupons) {
          const parsed = JSON.parse(rawCoupons);
          if (Array.isArray(parsed)) setSavedCoupons(parsed as SavedCoupon[]);
        }
      } catch {
        // ignore localStorage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const persistCoupons = (next: SavedCoupon[]) => {
    setSavedCoupons(next);
    try {
      window.localStorage.setItem(COUPONS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/matches', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.matches)) {
        setMatches(data.matches as Match[]);
        setSource(data.source === 'live-espn' ? 'live-espn' : 'fallback');
        setFetchedAt(data.fetchedAt ?? new Date().toISOString());
      }
    } catch {
      // ignore network error
    } finally {
      setRefreshing(false);
    }
  };

  const handleTogglePick = (
    match: Match,
    market: string,
    odds: number,
    probability: number,
    confidence: AIPick['confidence'],
    isCustomOdd = false
  ) => {
    setSelections((prev) => {
      const existing = prev.find((s) => s.matchId === match.id);
      if (existing && existing.market === market && !isCustomOdd) {
        return prev.filter((s) => s.matchId !== match.id);
      }
      const nextItem: CouponSelection = {
        matchId: match.id,
        matchName: `${match.homeTeam.shortName} - ${match.awayTeam.shortName}`,
        leagueName: match.leagueShortName,
        countryCode: match.countryCode,
        sport: match.sport,
        market,
        odds,
        probability,
        confidence,
        matchDate: match.date,
        isCustomOdd,
      };
      if (existing) {
        return prev.map((s) => (s.matchId === match.id ? nextItem : s));
      }
      return [...prev, nextItem];
    });
  };

  const handleRemoveSelection = (matchId: string) => {
    setSelections((prev) => prev.filter((s) => s.matchId !== matchId));
  };

  const handleSaveCoupon = (name: string, author: string) => {
    if (selections.length === 0) return;
    const totalOdds =
      Math.round(selections.reduce((acc, s) => acc * s.odds, 1) * 100) / 100;
    const newCoupon: SavedCoupon = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      author,
      createdAt: new Date().toISOString(),
      stake,
      totalOdds,
      selections: [...selections],
      status: 'bekliyor',
    };
    persistCoupons([newCoupon, ...savedCoupons]);
  };

  const handleUpdateCouponStatus = (id: string, status: SavedCoupon['status']) => {
    persistCoupons(
      savedCoupons.map((c) => (c.id === id ? { ...c, status } : c))
    );
  };

  const handleDeleteCoupon = (id: string) => {
    persistCoupons(savedCoupons.filter((c) => c.id !== id));
  };

  const handleSaveApiKey = () => {
    const trimmed = apiKeyDraft.trim();
    setApiKey(trimmed);
    try {
      if (trimmed) window.localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
      else window.localStorage.removeItem(API_KEY_STORAGE_KEY);
    } catch {
      // ignore
    }
    setApiKeyModalOpen(false);
  };

  // Selection lookup map
  const selectionMap = useMemo(() => {
    const map = new Map<string, CouponSelection>();
    for (const s of selections) map.set(s.matchId, s);
    return map;
  }, [selections]);

  // Date counts
  const dateCounts = useMemo(() => {
    let live = 0;
    let today = 0;
    let tomorrow = 0;
    let plus2 = 0;
    for (const m of matches) {
      if (m.status === 'live') live++;
      const diff = getDayDiffFromToday(m.date);
      if (diff === 0) today++;
      else if (diff === 1) tomorrow++;
      else if (diff !== null && diff >= 2) plus2++;
    }
    return { all: matches.length, live, today, tomorrow, plus2 };
  }, [matches]);

  // Matches filtered by Date + Sport
  const dateAndSportMatches = useMemo(() => {
    return matches.filter((m) => {
      if (dateFilter === 'live' && m.status !== 'live') return false;
      if (dateFilter === 'today' && getDayDiffFromToday(m.date) !== 0) return false;
      if (dateFilter === 'tomorrow' && getDayDiffFromToday(m.date) !== 1) return false;
      if (dateFilter === 'plus2') {
        const diff = getDayDiffFromToday(m.date);
        if (diff === null || diff < 2) return false;
      }
      if (sportFilter !== 'all' && m.sport !== sportFilter) return false;
      return true;
    });
  }, [matches, dateFilter, sportFilter]);

  // Available leagues for current date/sport slice
  const availableLeagues = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        shortName: string;
        countryCode: string;
        priority: number;
        count: number;
      }
    >();
    for (const m of dateAndSportMatches) {
      const existing = map.get(m.leagueId);
      if (existing) {
        existing.count++;
      } else {
        map.set(m.leagueId, {
          id: m.leagueId,
          name: m.leagueName,
          shortName: m.leagueShortName,
          countryCode: m.countryCode,
          priority: m.leaguePriority,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.priority - b.priority);
  }, [dateAndSportMatches]);

  // Final filtered bulletin matches
  const filteredBulletinMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dateAndSportMatches.filter((m) => {
      if (leagueFilter !== 'all' && m.leagueId !== leagueFilter) return false;
      if (sharpFilter === 'banko' && m.analysis.bestPick.probability < 64) {
        return false;
      }
      if (sharpFilter === 'over25' && (m.analysis.over25Prob ?? 0) < 58) {
        return false;
      }
      if (sharpFilter === 'btts' && (m.analysis.bttsProb ?? 0) < 56) {
        return false;
      }
      if (sharpFilter === 'pro' && m.analysis.dataQuality !== 'Pro') {
        return false;
      }
      if (q) {
        const hay =
          `${m.homeTeam.name} ${m.awayTeam.name} ${m.leagueName} ${m.countryCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dateAndSportMatches, leagueFilter, sharpFilter, searchQuery]);

  // Grouped by League
  const groupedLeagues = useMemo(() => {
    const groups = new Map<
      string,
      {
        leagueId: string;
        leagueName: string;
        countryCode: string;
        priority: number;
        sport: SportType;
        matches: Match[];
      }
    >();

    for (const m of filteredBulletinMatches) {
      const g = groups.get(m.leagueId);
      if (g) {
        g.matches.push(m);
      } else {
        groups.set(m.leagueId, {
          leagueId: m.leagueId,
          leagueName: m.leagueName,
          countryCode: m.countryCode,
          priority: m.leaguePriority,
          sport: m.sport,
          matches: [m],
        });
      }
    }

    return Array.from(groups.values())
      .map((g) => ({
        ...g,
        matches: [...g.matches].sort((a, b) => {
          if (a.status === 'live' && b.status !== 'live') return -1;
          if (b.status === 'live' && a.status !== 'live') return 1;
          return new Date(a.date).getTime() - new Date(b.date).getTime();
        }),
      }))
      .sort((a, b) => a.priority - b.priority);
  }, [filteredBulletinMatches]);

  // Quick Presets
  const applyPreset = (preset: 'banko3' | 'gol3' | 'high4') => {
    const pool = matches.filter((m) => m.status === 'upcoming');
    const sourcePool = pool.length >= 3 ? pool : matches;

    let picks: CouponSelection[] = [];

    if (preset === 'banko3') {
      const sorted = [...sourcePool].sort(
        (a, b) => b.analysis.bestPick.probability - a.analysis.bestPick.probability
      );
      picks = sorted.slice(0, 3).map((m) => ({
        matchId: m.id,
        matchName: `${m.homeTeam.shortName} - ${m.awayTeam.shortName}`,
        leagueName: m.leagueShortName,
        countryCode: m.countryCode,
        sport: m.sport,
        market: m.analysis.bestPick.market,
        odds: m.analysis.bestPick.odds,
        probability: m.analysis.bestPick.probability,
        confidence: m.analysis.bestPick.confidence,
        matchDate: m.date,
      }));
    } else if (preset === 'gol3') {
      const footballPool = sourcePool.filter(
        (m) => m.sport === 'football' && typeof m.analysis.over25Prob === 'number'
      );
      const sorted = [...footballPool].sort(
        (a, b) => (b.analysis.over25Prob ?? 0) - (a.analysis.over25Prob ?? 0)
      );
      picks = sorted.slice(0, 3).map((m) => {
        const prob = m.analysis.over25Prob ?? 55;
        const odds = m.odds.over25 ?? 1.82;
        return {
          matchId: m.id,
          matchName: `${m.homeTeam.shortName} - ${m.awayTeam.shortName}`,
          leagueName: m.leagueShortName,
          countryCode: m.countryCode,
          sport: m.sport,
          market: '2.5 Üst',
          odds,
          probability: prob,
          confidence: deriveConfidence(prob),
          matchDate: m.date,
        };
      });
    } else {
      const candidates = sourcePool.map((m) => {
        const valuePick =
          m.analysis.marketTable.find(
            (r) => r.odds >= 1.85 && r.odds <= 3.1 && r.probability >= 36
          ) ?? m.analysis.bestPick;
        return { match: m, pick: valuePick };
      });
      candidates.sort(
        (a, b) => b.pick.valueEdge + b.pick.kellyUnit - (a.pick.valueEdge + a.pick.kellyUnit)
      );
      picks = candidates.slice(0, 4).map(({ match: m, pick }) => ({
        matchId: m.id,
        matchName: `${m.homeTeam.shortName} - ${m.awayTeam.shortName}`,
        leagueName: m.leagueShortName,
        countryCode: m.countryCode,
        sport: m.sport,
        market: pick.market,
        odds: pick.odds,
        probability: pick.probability,
        confidence: deriveConfidence(pick.probability),
        matchDate: m.date,
      }));
    }

    if (picks.length > 0) {
      setSelections(picks);
    }
  };

  // Opportunity Scanner rows
  const scannerRows = useMemo(() => {
    const upcoming = matches.filter((m) => m.status === 'upcoming');
    const pool = upcoming.length > 0 ? upcoming : matches;

    interface OpportunityRow {
      id: string;
      match: Match;
      category: Exclude<ScannerCategory, 'all'>;
      market: string;
      probability: number;
      odds: number;
      fairOdds: number;
      valueEdge: number;
      kellyUnit: number;
      xgTotal: number;
    }

    const items: OpportunityRow[] = [];

    for (const m of pool) {
      const xgTotal =
        m.sport === 'football'
          ? (m.analysis.expectedHomeGoals ?? 0) + (m.analysis.expectedAwayGoals ?? 0)
          : 0;

      if (m.analysis.bestPick.probability >= 58) {
        const fairOdds =
          m.analysis.bestPick.probability > 0
            ? Math.round((100 / m.analysis.bestPick.probability) * 100) / 100
            : m.analysis.bestPick.odds;
        items.push({
          id: `${m.id}-banko`,
          match: m,
          category: 'banko',
          market: m.analysis.bestPick.market,
          probability: m.analysis.bestPick.probability,
          odds: m.analysis.bestPick.odds,
          fairOdds,
          valueEdge: m.analysis.bestPick.valueEdge,
          kellyUnit: m.analysis.bestPick.kellyUnit,
          xgTotal,
        });
      }

      if (m.sport === 'football' && (m.analysis.over25Prob ?? 0) >= 54) {
        const row = m.analysis.marketTable.find((r) =>
          r.market.toLowerCase().includes('2.5 üst')
        );
        const prob = row?.probability ?? m.analysis.over25Prob ?? 54;
        const odds = row?.odds ?? m.odds.over25 ?? 1.85;
        items.push({
          id: `${m.id}-over25`,
          match: m,
          category: 'over25',
          market: row?.market ?? '2.5 Üst',
          probability: prob,
          odds,
          fairOdds: row?.fairOdds ?? Math.round((100 / prob) * 100) / 100,
          valueEdge: row?.valueEdge ?? 0,
          kellyUnit: row?.kellyUnit ?? 3,
          xgTotal,
        });
      }

      if (m.sport === 'football' && (m.analysis.bttsProb ?? 0) >= 54) {
        const row = m.analysis.marketTable.find((r) =>
          r.market.toLowerCase().includes('kg var')
        );
        const prob = row?.probability ?? m.analysis.bttsProb ?? 54;
        const odds = row?.odds ?? m.odds.bttsYes ?? 1.8;
        items.push({
          id: `${m.id}-btts`,
          match: m,
          category: 'btts',
          market: row?.market ?? 'KG Var',
          probability: prob,
          odds,
          fairOdds: row?.fairOdds ?? Math.round((100 / prob) * 100) / 100,
          valueEdge: row?.valueEdge ?? 0,
          kellyUnit: row?.kellyUnit ?? 3,
          xgTotal,
        });
      }

      const surpriseRow = m.analysis.marketTable.find(
        (r) => r.odds >= 2.35 && r.probability >= 32
      );
      if (surpriseRow) {
        items.push({
          id: `${m.id}-surprise`,
          match: m,
          category: 'surprise',
          market: surpriseRow.market,
          probability: surpriseRow.probability,
          odds: surpriseRow.odds,
          fairOdds: surpriseRow.fairOdds,
          valueEdge: surpriseRow.valueEdge,
          kellyUnit: surpriseRow.kellyUnit,
          xgTotal,
        });
      }
    }

    const rawFiltered =
      scannerCategory === 'all'
        ? items
        : items.filter((item) => item.category === scannerCategory);

    const seen = new Set<string>();
    const filtered = rawFiltered.filter((item) => {
      const key = `${item.match.id}::${item.market.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return filtered.sort((a, b) => {
      const mul = scannerDesc ? -1 : 1;
      if (scannerSort === 'probability') return (a.probability - b.probability) * mul;
      if (scannerSort === 'xg') return (a.xgTotal - b.xgTotal) * mul;
      if (scannerSort === 'odds') return (a.odds - b.odds) * mul;
      return (a.kellyUnit - b.kellyUnit) * mul;
    });
  }, [matches, scannerCategory, scannerSort, scannerDesc]);

  // Top 4 Spotlight Matches
  const spotlightMatches = useMemo(() => {
    const active = matches.filter((m) => m.status !== 'finished');
    const pool = active.length >= 4 ? active : matches;
    return [...pool]
      .sort((a, b) => b.analysis.spotlightScore - a.analysis.spotlightScore)
      .slice(0, 4);
  }, [matches]);

  // Bankroll KPIs & Filters
  const ledgerAuthors = useMemo(() => {
    const set = new Set<string>();
    for (const c of savedCoupons) {
      if (c.author) set.add(c.author);
    }
    return Array.from(set);
  }, [savedCoupons]);

  const filteredCoupons = useMemo(() => {
    return savedCoupons.filter((c) => {
      if (ledgerStatusFilter !== 'all' && c.status !== ledgerStatusFilter) {
        return false;
      }
      if (ledgerAuthorFilter !== 'all' && c.author !== ledgerAuthorFilter) {
        return false;
      }
      return true;
    });
  }, [savedCoupons, ledgerStatusFilter, ledgerAuthorFilter]);

  const bankrollStats = useMemo(() => {
    let settledCount = 0;
    let wonCount = 0;
    let totalStakedSettled = 0;
    let totalReturned = 0;
    let pendingCount = 0;

    for (const c of filteredCoupons) {
      if (c.status === 'bekliyor') {
        pendingCount++;
        continue;
      }
      settledCount++;
      totalStakedSettled += c.stake;
      if (c.status === 'tuttu') {
        wonCount++;
        totalReturned += c.stake * c.totalOdds;
      }
    }

    const netProfit = Math.round((totalReturned - totalStakedSettled) * 100) / 100;
    const winRate = settledCount > 0 ? Math.round((wonCount / settledCount) * 100) : 0;
    const roi =
      totalStakedSettled > 0
        ? Math.round((netProfit / totalStakedSettled) * 1000) / 10
        : 0;

    return {
      totalCount: filteredCoupons.length,
      pendingCount,
      settledCount,
      wonCount,
      netProfit,
      winRate,
      roi,
    };
  }, [filteredCoupons]);

  const handleSortClick = (field: ScannerSort) => {
    if (scannerSort === field) {
      setScannerDesc((d) => !d);
    } else {
      setScannerSort(field);
      setScannerDesc(true);
    }
  };

  const mastheadDate = useMemo(() => formatMastheadDate(fetchedAt), [fetchedAt]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F3EFE6] text-[#141614]">
      {/* Broadsheet Newspaper Masthead */}
      <header className="border-b-2 border-[#141614] bg-[#FCFBF7]">
        {/* Top Dateline Strip */}
        <div className="border-b border-[#D4CCBC] bg-[#E9E3D5]/70">
          <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-5 font-mono text-[10px] font-semibold tracking-wider text-[#4A504A]">
            <div className="flex items-center gap-2">
              <span className="text-[#141614]">{mastheadDate}</span>
              <span className="hidden sm:inline text-[#767C74]">•</span>
              <span className="hidden sm:inline text-[#767C74]">
                DIXON-COLES xG &amp; KELLY BÜLTENİ
              </span>
            </div>
            <div className="flex items-center gap-2 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    dateCounts.live > 0
                      ? 'bg-[#C8321E] animate-live-dot'
                      : source === 'live-espn'
                      ? 'bg-[#0F4C3A]'
                      : 'bg-[#B4690E]'
                  }`}
                />
                <span className="text-[#141614]">
                  {source === 'live-espn' ? 'CANLI BÜLTEN' : 'FALLBACK'}
                </span>
              </span>
              <span className="text-[#767C74]">|</span>
              <span className="text-[#141614]">{matches.length} MAÇ</span>
              {dateCounts.live > 0 && (
                <>
                  <span className="text-[#767C74]">|</span>
                  <span className="font-bold text-[#C8321E]">
                    {dateCounts.live} CANLI
                  </span>
                </>
              )}
              <span className="hidden md:inline text-[#767C74]">
                ({formatShortTime(fetchedAt)})
              </span>
            </div>
          </div>
        </div>

        {/* Main Nameplate Row */}
        <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-3 px-3 py-3 sm:px-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <h1 className="font-serif text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141614] leading-none">
              SAHA
            </h1>
            <span className="h-6 w-[1.5px] bg-[#141614]/25 shrink-0" />
            <div className="min-w-0">
              <div className="truncate font-serif text-xs sm:text-sm font-semibold text-[#4A504A]">
                İstatistiksel İddaa Masası
              </div>
              <div className="hidden sm:block font-mono text-[10px] text-[#767C74]">
                Günlük Maç Analizi, Değerli Oranlar ve Kasa Defteri
              </div>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              title="Bülteni yenile"
              className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-[#141614] bg-[#FCFBF7] px-2.5 text-xs font-semibold text-[#141614] transition-colors hover:bg-[#E9E3D5] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#0F4C3A]' : ''}`}
              />
              <span className="hidden sm:inline">Yenile</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setApiKeyDraft(apiKey);
                setApiKeyModalOpen(true);
              }}
              title="Gemini AI API Anahtarı"
              className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-[#141614] bg-[#FCFBF7] px-2.5 text-xs font-semibold text-[#141614] transition-colors hover:bg-[#E9E3D5]"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#0F4C3A]" />
              <span className="hidden sm:inline">AI Anahtar</span>
              {apiKey && <span className="h-1.5 w-1.5 rounded-full bg-[#0F4C3A]" />}
            </button>
          </div>
        </div>
      </header>

      {/* 4-View Editorial Navigation Bar + Non-Overlapping Date Strip */}
      <nav className="sticky top-0 z-30 border-b border-[#141614] bg-[#FCFBF7]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-3 px-3 sm:px-5">
          {/* 4 Main Section Tabs */}
          <div className="flex items-center overflow-x-auto no-scrollbar">
            {(
              [
                {
                  id: 'bulletin',
                  label: 'Bülten',
                  icon: <LayoutList className="h-3.5 w-3.5" />,
                },
                {
                  id: 'scanner',
                  label: 'Fırsat Tarayıcı',
                  icon: <Radar className="h-3.5 w-3.5" />,
                },
                {
                  id: 'spotlight',
                  label: 'Günün Maçları',
                  icon: <Crosshair className="h-3.5 w-3.5" />,
                },
                {
                  id: 'bankroll',
                  label: 'Kasa & Geçmiş',
                  icon: <Wallet className="h-3.5 w-3.5" />,
                  badge: savedCoupons.length,
                },
              ] as Array<{
                id: MainView;
                label: string;
                icon: React.ReactNode;
                badge?: number;
              }>
            ).map((tab) => {
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveView(tab.id)}
                  className={`relative flex shrink-0 items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'text-[#0F4C3A]'
                      : 'text-[#4A504A] hover:text-[#141614]'
                  }`}
                >
                  <span className={active ? 'text-[#0F4C3A]' : 'text-[#767C74]'}>
                    {tab.icon}
                  </span>
                  {tab.label}
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span className="rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] px-1.5 py-[0.5px] font-mono text-[10px] font-bold text-[#141614] tabular-nums">
                      {tab.badge}
                    </span>
                  )}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#0F4C3A]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Desktop Date Filter Strip */}
          <div className="hidden lg:flex items-center gap-1 py-1.5">
            {(
              [
                { id: 'all', label: 'Tümü', count: dateCounts.all },
                { id: 'live', label: 'Canlı', count: dateCounts.live },
                { id: 'today', label: 'Bugün', count: dateCounts.today },
                { id: 'tomorrow', label: 'Yarın', count: dateCounts.tomorrow },
                { id: 'plus2', label: '+2 Gün', count: dateCounts.plus2 },
              ] as Array<{ id: DateFilter; label: string; count: number }>
            ).map((d) => {
              const active = dateFilter === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setDateFilter(d.id);
                    if (activeView !== 'bulletin') setActiveView('bulletin');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-[#141614] bg-[#0F4C3A] text-[#FCFBF7]'
                      : 'border-[#D4CCBC] bg-[#F3EFE6] text-[#4A504A] hover:border-[#141614] hover:text-[#141614]'
                  }`}
                >
                  {d.id === 'live' && d.count > 0 && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full animate-live-dot ${
                        active ? 'bg-[#FCFBF7]' : 'bg-[#C8321E]'
                      }`}
                    />
                  )}
                  <span>{d.label}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-[#FCFBF7]/80' : 'text-[#767C74]'
                    }`}
                  >
                    {d.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Date Strip (separate stacked row < lg so it never overlaps tabs) */}
        <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto border-t border-[#D4CCBC] bg-[#F3EFE6] px-3 py-1.5 no-scrollbar">
          {(
            [
              { id: 'all', label: 'Tümü', count: dateCounts.all },
              { id: 'live', label: 'Canlı', count: dateCounts.live },
              { id: 'today', label: 'Bugün', count: dateCounts.today },
              { id: 'tomorrow', label: 'Yarın', count: dateCounts.tomorrow },
              { id: 'plus2', label: '+2 Gün', count: dateCounts.plus2 },
            ] as Array<{ id: DateFilter; label: string; count: number }>
          ).map((d) => {
            const active = dateFilter === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setDateFilter(d.id);
                  if (activeView !== 'bulletin') setActiveView('bulletin');
                }}
                className={`inline-flex shrink-0 items-center gap-1 rounded-[2px] border px-2.5 py-1 text-[11px] font-semibold ${
                  active
                    ? 'border-[#141614] bg-[#0F4C3A] text-[#FCFBF7]'
                    : 'border-[#D4CCBC] bg-[#FCFBF7] text-[#4A504A]'
                }`}
              >
                {d.id === 'live' && d.count > 0 && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full animate-live-dot ${
                      active ? 'bg-[#FCFBF7]' : 'bg-[#C8321E]'
                    }`}
                  />
                )}
                <span>{d.label}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active ? 'text-[#FCFBF7]/80' : 'text-[#767C74]'
                  }`}
                >
                  {d.count}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content + Sticky Paper Coupon Slip */}
      <main className="mx-auto flex w-full max-w-[1480px] flex-1 items-start gap-5 px-3 pb-24 pt-4 sm:px-5 lg:pb-10">
        <div className="min-w-0 flex-1 space-y-3.5">
          {/* ============================================================== */}
          {/* VIEW 1: BÜLTEN */}
          {/* ============================================================== */}
          {activeView === 'bulletin' && (
            <>
              {/* Compact Control Bar: Search, Sport Toggle, Quick Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] p-2.5 shadow-[2px_2px_0_#141614]">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                  {/* Search */}
                  <div className="relative flex-1 min-w-[180px] max-w-xs">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#767C74]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Takım veya lig ara..."
                      className="h-8 w-full rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6]/60 pl-8 pr-7 text-xs text-[#141614] placeholder-[#767C74] outline-none focus:border-[#0F4C3A] focus:bg-[#FCFBF7]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#767C74] hover:text-[#141614]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Sport Segmented Toggle */}
                  <div className="flex items-center rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] p-0.5">
                    {(
                      [
                        { id: 'all', label: 'Tümü' },
                        { id: 'football', label: 'Futbol' },
                        { id: 'basketball', label: 'Basketbol' },
                      ] as Array<{ id: SportFilter; label: string }>
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSportFilter(s.id);
                          setLeagueFilter('all');
                        }}
                        className={`rounded-[2px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          sportFilter === s.id
                            ? 'bg-[#141614] text-[#FCFBF7]'
                            : 'text-[#4A504A] hover:text-[#141614]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="hidden sm:inline font-mono text-[10px] font-bold uppercase tracking-wider text-[#767C74] mr-1">
                    Hazır Kurgu:
                  </span>
                  <button
                    type="button"
                    onClick={() => applyPreset('banko3')}
                    className="inline-flex h-7 items-center gap-1 rounded-[2px] border border-[#0F4C3A] bg-[#0F4C3A]/10 px-2.5 text-[11px] font-bold text-[#0F4C3A] transition-colors hover:bg-[#0F4C3A] hover:text-[#FCFBF7]"
                  >
                    <ShieldCheck className="h-3 w-3" />
                    Banko 3&apos;lü
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('gol3')}
                    className="inline-flex h-7 items-center gap-1 rounded-[2px] border border-[#1D4ED8]/70 bg-[#1D4ED8]/8 px-2.5 text-[11px] font-bold text-[#1D4ED8] transition-colors hover:bg-[#1D4ED8] hover:text-[#FCFBF7]"
                  >
                    <BarChart3 className="h-3 w-3" />
                    Gol 3&apos;lüsü
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('high4')}
                    className="inline-flex h-7 items-center gap-1 rounded-[2px] border border-[#B4690E]/80 bg-[#B4690E]/10 px-2.5 text-[11px] font-bold text-[#B4690E] transition-colors hover:bg-[#B4690E] hover:text-[#FCFBF7]"
                  >
                    <Zap className="h-3 w-3" />
                    Yüksek Oran 4&apos;lü
                  </button>
                </div>
              </div>

              {/* Quick Sharp Filters + League Pills */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#767C74] mr-1">
                    <SlidersHorizontal className="h-3 w-3" />
                    Filtre:
                  </span>
                  {(
                    [
                      { id: 'all', label: 'Tümü' },
                      { id: 'banko', label: 'Banko ≥%64' },
                      { id: 'over25', label: '2.5 Üst ≥%58' },
                      { id: 'btts', label: 'KG Var ≥%56' },
                      { id: 'pro', label: 'Pro Veri' },
                    ] as Array<{ id: SharpFilter; label: string }>
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSharpFilter(f.id)}
                      className={`rounded-[2px] border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        sharpFilter === f.id
                          ? 'border-[#141614] bg-[#0F4C3A] text-[#FCFBF7]'
                          : 'border-[#D4CCBC] bg-[#FCFBF7] text-[#4A504A] hover:border-[#141614] hover:text-[#141614]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* League Filter Pills */}
                {availableLeagues.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setLeagueFilter('all')}
                      className={`shrink-0 rounded-[2px] border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        leagueFilter === 'all'
                          ? 'border-[#141614] bg-[#141614] text-[#FCFBF7]'
                          : 'border-[#D4CCBC] bg-[#FCFBF7] text-[#4A504A] hover:border-[#141614]'
                      }`}
                    >
                      Tüm Ligler ({dateAndSportMatches.length})
                    </button>
                    {availableLeagues.map((lg) => (
                      <button
                        key={lg.id}
                        type="button"
                        onClick={() =>
                          setLeagueFilter(leagueFilter === lg.id ? 'all' : lg.id)
                        }
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          leagueFilter === lg.id
                            ? 'border-[#0F4C3A] bg-[#0F4C3A]/12 text-[#0F4C3A]'
                            : 'border-[#D4CCBC] bg-[#FCFBF7] text-[#4A504A] hover:border-[#141614] hover:text-[#141614]'
                        }`}
                      >
                        <span className="font-mono text-[9.5px] font-bold text-[#767C74]">
                          {lg.countryCode}
                        </span>
                        <span>{lg.shortName}</span>
                        <span className="font-mono text-[10px] text-[#767C74] tabular-nums">
                          {lg.count}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* League Groups */}
              {groupedLeagues.length === 0 ? (
                <div className="rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] px-6 py-12 text-center shadow-[2px_2px_0_#141614]">
                  <div className="font-serif text-base font-bold text-[#141614]">
                    Filtrelerle Eşleşen Maç Bulunamadı
                  </div>
                  <p className="mt-1 text-xs text-[#4A504A]">
                    Tarih, lig veya keskin filtreleri sıfırlayarak tüm bülteni görebilirsin.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDateFilter('all');
                      setSportFilter('all');
                      setSharpFilter('all');
                      setLeagueFilter('all');
                      setSearchQuery('');
                    }}
                    className="mt-3 rounded-[2px] border-[1.5px] border-[#141614] bg-[#0F4C3A] px-3.5 py-1.5 text-xs font-bold text-[#FCFBF7] shadow-[2px_2px_0_#141614]"
                  >
                    Filtreleri Sıfırla
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {groupedLeagues.map((group) => {
                    const isCollapsed = Boolean(collapsedLeagues[group.leagueId]);
                    return (
                      <section
                        key={group.leagueId}
                        className="overflow-hidden rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] shadow-[2px_2px_0_#141614]"
                      >
                        {/* Collapsible League Header */}
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedLeagues((prev) => ({
                              ...prev,
                              [group.leagueId]: !prev[group.leagueId],
                            }))
                          }
                          className="flex w-full items-center justify-between gap-2 border-b-[1.5px] border-[#141614] bg-[#E9E3D5] px-3 py-2 text-left transition-colors hover:bg-[#DFD7C5]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isCollapsed ? (
                              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#141614]" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#141614]" />
                            )}
                            <span className="rounded-[2px] border border-[#141614] bg-[#FCFBF7] px-1.5 py-[0.5px] font-mono text-[10px] font-bold text-[#141614]">
                              {group.countryCode}
                            </span>
                            <span className="truncate font-serif text-sm font-bold text-[#141614]">
                              {group.leagueName}
                            </span>
                            <span className="rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] px-1.5 py-[0.5px] font-mono text-[10px] font-semibold text-[#4A504A] tabular-nums">
                              {group.matches.length}
                            </span>
                          </div>

                          {/* Desktop Column Alignment Hints — matches MatchRow xl grid */}
                          {!isCollapsed && (
                            <div className="hidden xl:grid xl:grid-cols-[66px_242px_102px_58px] items-center gap-1.5 text-center font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#4A504A]">
                              <span>Proj / xG</span>
                              <span>
                                {group.sport === 'basketball'
                                  ? 'MS 1 • MS 2 • Üst'
                                  : '1 • X • 2 • 2.5Ü • KGV'}
                              </span>
                              <span>Model</span>
                              <span className="text-right">Detay</span>
                            </div>
                          )}
                        </button>

                        {!isCollapsed && (
                          <div className="divide-y divide-[#D4CCBC]">
                            {group.matches.map((match) => (
                              <MatchRow
                                key={match.id}
                                match={match}
                                selectedSelection={selectionMap.get(match.id)}
                                onTogglePick={handleTogglePick}
                                onOpenReport={setActiveMatch}
                              />
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* ============================================================== */}
          {/* VIEW 2: FIRSAT TARAYICI */}
          {/* ============================================================== */}
          {activeView === 'scanner' && (
            <div className="space-y-3.5">
              {/* Scanner Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] p-3 shadow-[2px_2px_0_#141614]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Tümü' },
                      { id: 'banko', label: 'Banko' },
                      { id: 'over25', label: '2.5 Üst' },
                      { id: 'btts', label: 'KG Var' },
                      { id: 'surprise', label: 'Sürpriz' },
                    ] as Array<{ id: ScannerCategory; label: string }>
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setScannerCategory(cat.id)}
                      className={`rounded-[2px] border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        scannerCategory === cat.id
                          ? 'border-[#141614] bg-[#0F4C3A] text-[#FCFBF7]'
                          : 'border-[#D4CCBC] bg-[#F3EFE6] text-[#4A504A] hover:border-[#141614] hover:text-[#141614]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#767C74]">
                    Sırala:
                  </span>
                  {(
                    [
                      { id: 'probability', label: 'Olasılık' },
                      { id: 'xg', label: 'xG' },
                      { id: 'odds', label: 'Oran' },
                      { id: 'kelly', label: 'Kelly' },
                    ] as Array<{ id: ScannerSort; label: string }>
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSortClick(s.id)}
                      className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 font-semibold transition-colors ${
                        scannerSort === s.id
                          ? 'border-[#141614] bg-[#141614] text-[#FCFBF7]'
                          : 'border-[#D4CCBC] bg-[#F3EFE6] text-[#4A504A] hover:border-[#141614]'
                      }`}
                    >
                      {s.label}
                      {scannerSort === s.id && (
                        <ArrowDownUp className="h-3 w-3 text-[#FCFBF7]" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sortable Opportunities Table */}
              <div className="overflow-hidden rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] shadow-[2px_2px_0_#141614]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b-[1.5px] border-[#141614] bg-[#E9E3D5] font-mono text-[10px] font-bold uppercase tracking-wider text-[#4A504A]">
                        <th className="px-3.5 py-2.5">Karşılaşma &amp; Zaman</th>
                        <th className="px-2.5 py-2.5">Tercih</th>
                        <th className="px-2.5 py-2.5 text-right">Olasılık</th>
                        <th className="px-2.5 py-2.5 text-right">xG</th>
                        <th className="px-2.5 py-2.5 text-right">Oran</th>
                        <th className="px-2.5 py-2.5 text-right">EV %</th>
                        <th className="px-2.5 py-2.5 text-right">Kelly</th>
                        <th className="px-3.5 py-2.5 text-right">İşlem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D4CCBC]">
                      {scannerRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="px-4 py-10 text-center text-xs text-[#767C74]"
                          >
                            Bu kategori için uygun fırsat bulunamadı.
                          </td>
                        </tr>
                      ) : (
                        scannerRows.slice(0, 60).map((item) => {
                          const isSelected =
                            selectionMap.get(item.match.id)?.market === item.market;
                          return (
                            <tr
                              key={item.id}
                              className="transition-colors hover:bg-[#E9E3D5]/45"
                            >
                              <td className="px-3.5 py-2.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] px-1 py-[0.5px] font-mono text-[9px] font-bold text-[#4A504A]">
                                    {item.match.countryCode}
                                  </span>
                                  <span className="text-[10.5px] font-medium text-[#767C74]">
                                    {item.match.leagueShortName}
                                  </span>
                                  <span className="text-[#767C74]">•</span>
                                  <span
                                    className={`font-mono text-[10.5px] font-bold tabular-nums ${
                                      item.match.status === 'live'
                                        ? 'text-[#C8321E]'
                                        : 'text-[#141614]'
                                    }`}
                                  >
                                    {formatExplicitMatchTime(item.match)}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveMatch(item.match)}
                                  className="mt-0.5 text-left text-xs font-semibold text-[#141614] hover:text-[#0F4C3A] hover:underline"
                                >
                                  {item.match.homeTeam.name} - {item.match.awayTeam.name}
                                </button>
                              </td>

                              <td className="px-2.5 py-2.5">
                                <span
                                  className={`inline-block rounded-[2px] border px-2 py-0.5 text-[11px] font-bold ${
                                    item.category === 'banko'
                                      ? 'border-[#0F4C3A] bg-[#0F4C3A]/10 text-[#0F4C3A]'
                                      : item.category === 'over25'
                                      ? 'border-[#1D4ED8]/60 bg-[#1D4ED8]/10 text-[#1D4ED8]'
                                      : item.category === 'btts'
                                      ? 'border-[#B4690E]/70 bg-[#B4690E]/10 text-[#B4690E]'
                                      : 'border-[#141614]/40 bg-[#E9E3D5] text-[#141614]'
                                  }`}
                                >
                                  {item.market}
                                </span>
                              </td>

                              <td className="px-2.5 py-2.5 text-right font-mono font-bold text-[#141614] tabular-nums">
                                %{item.probability}
                              </td>

                              <td className="px-2.5 py-2.5 text-right font-mono text-[#4A504A] tabular-nums">
                                {item.xgTotal > 0 ? item.xgTotal.toFixed(2) : '—'}
                              </td>

                              <td className="px-2.5 py-2.5 text-right font-mono font-bold text-[#141614] tabular-nums">
                                {item.odds.toFixed(2)}
                              </td>

                              <td
                                className={`px-2.5 py-2.5 text-right font-mono font-bold tabular-nums ${
                                  item.valueEdge > 0
                                    ? 'text-[#0F4C3A]'
                                    : item.valueEdge < -4
                                    ? 'text-[#C8321E]'
                                    : 'text-[#767C74]'
                                }`}
                              >
                                {item.valueEdge > 0 ? '+' : ''}
                                {item.valueEdge.toFixed(1)}%
                              </td>

                              <td className="px-2.5 py-2.5 text-right font-mono font-semibold text-[#B4690E] tabular-nums">
                                {item.kellyUnit}/10
                              </td>

                              <td className="px-3.5 py-2.5 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleTogglePick(
                                        item.match,
                                        item.market,
                                        item.odds,
                                        item.probability,
                                        deriveConfidence(item.probability)
                                      )
                                    }
                                    className={`rounded-[2px] border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                      isSelected
                                        ? 'border-[#0F4C3A] bg-[#0F4C3A] text-[#FCFBF7]'
                                        : 'border-[#141614] bg-[#FCFBF7] text-[#141614] hover:bg-[#141614] hover:text-[#FCFBF7]'
                                    }`}
                                  >
                                    {isSelected ? 'Eklendi' : 'Ekle'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setActiveMatch(item.match)}
                                    className="rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] px-2 py-1 text-[11px] font-semibold text-[#4A504A] hover:border-[#141614] hover:text-[#141614]"
                                  >
                                    Rapor
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 3: GÜNÜN MAÇLARI (TOP 4 SPOTLIGHT) */}
          {/* ============================================================== */}
          {activeView === 'spotlight' && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {spotlightMatches.map((m) => {
                const isSelected =
                  selectionMap.get(m.id)?.market === m.analysis.bestPick.market;
                const homeAtk = m.homeTeam.standing?.attackIndex ?? Math.round(m.homeTeam.winRate * 100);
                const awayAtk = m.awayTeam.standing?.attackIndex ?? Math.round(m.awayTeam.winRate * 100);
                const homeDef = m.homeTeam.standing?.defenseIndex ?? m.analysis.homeWinProb;
                const awayDef = m.awayTeam.standing?.defenseIndex ?? m.analysis.awayWinProb;
                const isStandingBased = Boolean(
                  m.homeTeam.standing && m.awayTeam.standing
                );
                const xgHome = m.analysis.expectedHomeGoals ?? 0;
                const xgAway = m.analysis.expectedAwayGoals ?? 0;
                const xgTotal = xgHome + xgAway;
                const xgHomePct = xgTotal > 0 ? (xgHome / xgTotal) * 100 : 50;

                return (
                  <article
                    key={m.id}
                    className="flex flex-col justify-between rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] overflow-hidden shadow-[2px_2px_0_#141614]"
                  >
                    {/* Card Header */}
                    <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-[#141614] bg-[#E9E3D5] px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="rounded-[2px] border border-[#141614] bg-[#FCFBF7] px-1.5 py-[0.5px] font-mono text-[10px] font-bold text-[#141614]">
                          {m.countryCode}
                        </span>
                        <span className="truncate text-xs font-bold text-[#141614]">
                          {m.leagueName}
                        </span>
                        <span
                          className={`rounded-[2px] px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums ${
                            m.status === 'live'
                              ? 'bg-[#C8321E] text-[#FCFBF7]'
                              : 'border border-[#D4CCBC] bg-[#FCFBF7] text-[#141614]'
                          }`}
                        >
                          {formatExplicitMatchTime(m)}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-[2px] border border-[#0F4C3A] bg-[#0F4C3A] px-2 py-0.5 font-mono text-[10px] font-bold text-[#FCFBF7] tabular-nums">
                        SPOTLIGHT {m.analysis.spotlightScore}
                      </span>
                    </div>

                    <div className="p-4 space-y-4">
                      {/* Teams Row */}
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {m.homeTeam.logo && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={m.homeTeam.logo}
                                alt={m.homeTeam.name}
                                className="h-6 w-6 shrink-0 object-contain"
                              />
                            )}
                            <span className="truncate font-serif text-sm font-bold text-[#141614]">
                              {m.homeTeam.name}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            {m.homeTeam.standing && (
                              <span className="rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] px-1 font-mono text-[10px] font-bold text-[#4A504A] tabular-nums">
                                #{m.homeTeam.standing.rank}
                              </span>
                            )}
                            <span className="inline-flex gap-1">
                              {parseFormDots(m.homeTeam.form).map((r, i) => (
                                <span
                                  key={i}
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    r === 'W'
                                      ? 'bg-[#0F4C3A]'
                                      : r === 'D'
                                      ? 'bg-[#B4690E]'
                                      : 'bg-[#C8321E]'
                                  }`}
                                />
                              ))}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-[2px] border border-[#141614] bg-[#FFFDF5] px-3 py-1.5 text-center">
                          <div className="font-mono text-base font-bold text-[#141614] tabular-nums">
                            {m.analysis.predictedScore}
                          </div>
                          <div className="font-mono text-[10px] font-semibold text-[#0F4C3A] tabular-nums">
                            {xgTotal > 0 ? `${xgTotal.toFixed(2)} xG` : m.odds.totalLine ? `Barem ${m.odds.totalLine}` : 'Proj.'}
                          </div>
                        </div>

                        <div className="min-w-0 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <span className="truncate font-serif text-sm font-bold text-[#141614]">
                              {m.awayTeam.name}
                            </span>
                            {m.awayTeam.logo && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={m.awayTeam.logo}
                                alt={m.awayTeam.name}
                                className="h-6 w-6 shrink-0 object-contain"
                              />
                            )}
                          </div>
                          <div className="mt-1 flex items-center justify-end gap-1.5">
                            <span className="inline-flex gap-1">
                              {parseFormDots(m.awayTeam.form).map((r, i) => (
                                <span
                                  key={i}
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    r === 'W'
                                      ? 'bg-[#0F4C3A]'
                                      : r === 'D'
                                      ? 'bg-[#B4690E]'
                                      : 'bg-[#C8321E]'
                                  }`}
                                />
                              ))}
                            </span>
                            {m.awayTeam.standing && (
                              <span className="rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] px-1 font-mono text-[10px] font-bold text-[#4A504A] tabular-nums">
                                #{m.awayTeam.standing.rank}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Side-by-Side Attack / Defense + xG Gauge */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6]/60 p-2.5 space-y-2">
                          <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase text-[#4A504A]">
                            <span>{isStandingBased ? 'Hücum İndeksi' : 'Galibiyet %'}</span>
                            <span className="tabular-nums">
                              <span className="font-bold text-[#0F4C3A]">{homeAtk}</span> /{' '}
                              <span className="font-bold text-[#1D4ED8]">{awayAtk}</span>
                            </span>
                          </div>
                          <div className="flex h-1.5 gap-1">
                            <div className="flex-1 overflow-hidden rounded-[1px] bg-[#D4CCBC]">
                              <div
                                className="h-full bg-[#0F4C3A]"
                                style={{
                                  width: `${Math.min(100, (homeAtk / (isStandingBased ? 150 : 100)) * 100)}%`,
                                }}
                              />
                            </div>
                            <div className="flex-1 overflow-hidden rounded-[1px] bg-[#D4CCBC]">
                              <div
                                className="h-full bg-[#1D4ED8]"
                                style={{
                                  width: `${Math.min(100, (awayAtk / (isStandingBased ? 150 : 100)) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase text-[#4A504A]">
                            <span>{isStandingBased ? 'Savunma İndeksi' : 'Model MS %'}</span>
                            <span className="tabular-nums">
                              <span className="font-bold text-[#0F4C3A]">{homeDef}</span> /{' '}
                              <span className="font-bold text-[#1D4ED8]">{awayDef}</span>
                            </span>
                          </div>
                          <div className="flex h-1.5 gap-1">
                            <div className="flex-1 overflow-hidden rounded-[1px] bg-[#D4CCBC]">
                              <div
                                className="h-full bg-[#0F4C3A]"
                                style={{
                                  width: `${Math.min(100, (homeDef / (isStandingBased ? 150 : 100)) * 100)}%`,
                                }}
                              />
                            </div>
                            <div className="flex-1 overflow-hidden rounded-[1px] bg-[#D4CCBC]">
                              <div
                                className="h-full bg-[#1D4ED8]"
                                style={{
                                  width: `${Math.min(100, (awayDef / (isStandingBased ? 150 : 100)) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* xG Gauge + Top 3 Scores */}
                        <div className="rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6]/60 p-2.5 flex flex-col justify-between gap-2">
                          <div>
                            <div className="mb-1 flex items-center justify-between font-mono text-[10px] font-semibold uppercase text-[#4A504A]">
                              <span>xG Paylaşımı</span>
                              <span className="font-bold text-[#141614] tabular-nums">
                                {xgTotal > 0
                                  ? `${xgHome.toFixed(2)} - ${xgAway.toFixed(2)}`
                                  : `%${m.analysis.homeWinProb} - %${m.analysis.awayWinProb}`}
                              </span>
                            </div>
                            <div className="flex h-2 w-full overflow-hidden rounded-[1px] bg-[#D4CCBC]">
                              <div
                                className="h-full bg-[#0F4C3A]"
                                style={{
                                  width: `${xgTotal > 0 ? xgHomePct : m.analysis.homeWinProb}%`,
                                }}
                              />
                              <div
                                className="h-full bg-[#1D4ED8]"
                                style={{
                                  width: `${xgTotal > 0 ? 100 - xgHomePct : m.analysis.awayWinProb}%`,
                                }}
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {m.analysis.topScores.slice(0, 3).map((s, idx) => (
                              <span
                                key={`${s.score}-${idx}`}
                                className="rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] px-2 py-0.5 font-mono text-[10px] font-bold text-[#141614] tabular-nums"
                              >
                                {s.score}{' '}
                                <span className="font-normal text-[#767C74]">
                                  %{s.probability.toFixed(0)}
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Best Pick + Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D4CCBC] pt-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-[2px] border border-[#0F4C3A] bg-[#0F4C3A]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#0F4C3A]">
                              {m.analysis.bestPick.confidence}
                            </span>
                            <span className="text-xs font-bold text-[#141614]">
                              {m.analysis.bestPick.market}
                            </span>
                            <span className="font-mono text-xs font-bold text-[#0F4C3A] tabular-nums">
                              {m.analysis.bestPick.odds.toFixed(2)}
                            </span>
                            <span className="font-mono text-[11px] text-[#767C74] tabular-nums">
                              (%{m.analysis.bestPick.probability})
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-1 text-[11px] text-[#4A504A]">
                            {m.analysis.tacticalNote}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleTogglePick(
                                m,
                                m.analysis.bestPick.market,
                                m.analysis.bestPick.odds,
                                m.analysis.bestPick.probability,
                                m.analysis.bestPick.confidence
                              )
                            }
                            className={`h-8 rounded-[2px] border-[1.5px] border-[#141614] px-3 text-xs font-bold transition-colors ${
                              isSelected
                                ? 'bg-[#E9E3D5] text-[#0F4C3A]'
                                : 'bg-[#0F4C3A] text-[#FCFBF7] shadow-[2px_2px_0_#141614]'
                            }`}
                          >
                            {isSelected ? 'Kuponda' : 'Kupona Ekle'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveMatch(m)}
                            className="h-8 rounded-[2px] border border-[#141614] bg-[#FCFBF7] px-3 text-xs font-semibold text-[#141614] hover:bg-[#141614] hover:text-[#FCFBF7]"
                          >
                            Rapor
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 4: KASA & GEÇMİŞ */}
          {/* ============================================================== */}
          {activeView === 'bankroll' && (
            <div className="space-y-4">
              {/* 4 KPI Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] p-3.5 shadow-[2px_2px_0_#141614]">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#767C74]">
                    Net Kâr / Zarar
                  </div>
                  <div
                    className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                      bankrollStats.netProfit > 0
                        ? 'text-[#0F4C3A]'
                        : bankrollStats.netProfit < 0
                        ? 'text-[#C8321E]'
                        : 'text-[#141614]'
                    }`}
                  >
                    {bankrollStats.netProfit > 0 ? '+' : ''}
                    {bankrollStats.netProfit.toLocaleString('tr-TR', {
                      maximumFractionDigits: 0,
                    })}{' '}
                    TL
                  </div>
                </div>

                <div className="rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] p-3.5 shadow-[2px_2px_0_#141614]">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#767C74]">
                    Başarı Oranı
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[#141614] tabular-nums">
                    %{bankrollStats.winRate}
                    <span className="ml-1.5 text-xs font-normal text-[#767C74]">
                      ({bankrollStats.wonCount}/{bankrollStats.settledCount})
                    </span>
                  </div>
                </div>

                <div className="rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] p-3.5 shadow-[2px_2px_0_#141614]">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#767C74]">
                    Toplam ROI
                  </div>
                  <div
                    className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                      bankrollStats.roi > 0
                        ? 'text-[#0F4C3A]'
                        : bankrollStats.roi < 0
                        ? 'text-[#C8321E]'
                        : 'text-[#141614]'
                    }`}
                  >
                    {bankrollStats.roi > 0 ? '+' : ''}
                    {bankrollStats.roi.toFixed(1)}%
                  </div>
                </div>

                <div className="rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] p-3.5 shadow-[2px_2px_0_#141614]">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#767C74]">
                    Kayıtlı Kupon
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[#141614] tabular-nums">
                    {bankrollStats.totalCount}
                    <span className="ml-1.5 text-xs font-semibold text-[#B4690E]">
                      ({bankrollStats.pendingCount} bekliyor)
                    </span>
                  </div>
                </div>
              </div>

              {/* SVG Bankroll Curve */}
              <BankrollCurveChart coupons={filteredCoupons} />

              {/* Ledger Filters */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Tümü' },
                      { id: 'bekliyor', label: 'Bekliyor' },
                      { id: 'tuttu', label: 'Tuttu' },
                      { id: 'yattı', label: 'Yattı' },
                    ] as Array<{ id: 'all' | SavedCoupon['status']; label: string }>
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setLedgerStatusFilter(st.id)}
                      className={`rounded-[2px] border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        ledgerStatusFilter === st.id
                          ? 'border-[#141614] bg-[#141614] text-[#FCFBF7]'
                          : 'border-[#D4CCBC] bg-[#F3EFE6] text-[#4A504A] hover:border-[#141614]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {ledgerAuthors.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10.5px] font-bold uppercase text-[#767C74]">
                      Hazırlayan:
                    </span>
                    <select
                      value={ledgerAuthorFilter}
                      onChange={(e) => setLedgerAuthorFilter(e.target.value)}
                      className="h-8 rounded-[2px] border border-[#141614]/40 bg-[#FFFDF5] px-2.5 text-xs font-semibold text-[#141614] outline-none focus:border-[#0F4C3A]"
                    >
                      <option value="all">Tüm Grup</option>
                      {ledgerAuthors.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Saved Coupons List */}
              {filteredCoupons.length === 0 ? (
                <div className="rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] px-6 py-10 text-center">
                  <Trophy className="mx-auto h-6 w-6 text-[#767C74]" />
                  <div className="mt-2 font-serif text-sm font-bold text-[#141614]">
                    Kayıtlı Kupon Bulunamadı
                  </div>
                  <p className="mt-1 text-[11.5px] text-[#4A504A]">
                    Sağdaki İddaa Kuponundan kupon kaydederek arkadaş grubunun kasa takibini başlatabilirsin.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredCoupons.map((coupon) => {
                    const payout = Math.round(coupon.stake * coupon.totalOdds * 100) / 100;
                    const realized =
                      coupon.status === 'tuttu'
                        ? payout - coupon.stake
                        : coupon.status === 'yattı'
                        ? -coupon.stake
                        : null;

                    return (
                      <div
                        key={coupon.id}
                        className="rounded-[2px] border-[1.5px] border-[#141614] bg-[#FFFDF5] overflow-hidden shadow-[2px_2px_0_#141614]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#141614]/30 bg-[#E9E3D5]/70 px-4 py-2.5">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="font-serif text-sm font-bold text-[#141614]">
                              {coupon.name}
                            </span>
                            <span className="rounded-[2px] border border-[#1D4ED8]/40 bg-[#1D4ED8]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                              {coupon.author}
                            </span>
                            <span className="font-mono text-[10px] text-[#767C74] tabular-nums">
                              {formatCouponDateTime(coupon.createdAt)}
                            </span>
                          </div>

                          {/* Status Toggle */}
                          <div className="flex items-center gap-1">
                            {(['bekliyor', 'tuttu', 'yattı'] as SavedCoupon['status'][]).map(
                              (st) => {
                                const active = coupon.status === st;
                                const activeStyle =
                                  st === 'tuttu'
                                    ? 'border-[#0F4C3A] bg-[#0F4C3A] text-[#FCFBF7]'
                                    : st === 'yattı'
                                    ? 'border-[#C8321E] bg-[#C8321E] text-[#FCFBF7]'
                                    : 'border-[#B4690E] bg-[#B4690E] text-[#FCFBF7]';
                                return (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => handleUpdateCouponStatus(coupon.id, st)}
                                    className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-bold uppercase transition-colors ${
                                      active
                                        ? activeStyle
                                        : 'border-[#D4CCBC] bg-[#FCFBF7] text-[#4A504A] hover:border-[#141614]'
                                    }`}
                                  >
                                    {st}
                                  </button>
                                );
                              }
                            )}
                          </div>
                        </div>

                        <div className="p-3.5 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {coupon.selections.map((leg, i) => (
                              <div
                                key={`${coupon.id}-${leg.matchId}-${i}`}
                                className="flex items-center justify-between gap-2 rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] px-2.5 py-1.5 text-xs"
                              >
                                <div className="min-w-0">
                                  <span className="truncate block font-semibold text-[#141614]">
                                    {leg.matchName}
                                  </span>
                                  <span className="text-[10.5px] font-bold text-[#0F4C3A]">
                                    {leg.market}
                                  </span>
                                </div>
                                <span className="shrink-0 font-mono text-xs font-bold text-[#141614] tabular-nums">
                                  {leg.odds.toFixed(2)}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[#141614]/25 pt-2.5">
                            <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                              <span className="text-[#4A504A]">
                                Oran:{' '}
                                <strong className="text-[#141614]">
                                  {coupon.totalOdds.toFixed(2)}
                                </strong>
                              </span>
                              <span className="text-[#4A504A]">
                                Misli:{' '}
                                <strong className="text-[#141614]">
                                  {coupon.stake} TL
                                </strong>
                              </span>
                              <span className="text-[#4A504A]">
                                Dönüş:{' '}
                                <strong className="text-[#141614]">
                                  {payout.toLocaleString('tr-TR', {
                                    maximumFractionDigits: 0,
                                  })}{' '}
                                  TL
                                </strong>
                              </span>
                              {realized !== null && (
                                <span
                                  className={`font-bold ${
                                    realized >= 0 ? 'text-[#0F4C3A]' : 'text-[#C8321E]'
                                  }`}
                                >
                                  Net: {realized >= 0 ? '+' : ''}
                                  {realized.toLocaleString('tr-TR', {
                                    maximumFractionDigits: 0,
                                  })}{' '}
                                  TL
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = analyzeCoupon(
                                    coupon.selections,
                                    coupon.stake
                                  );
                                  try {
                                    await navigator.clipboard.writeText(
                                      res.whatsappText
                                    );
                                    setCopiedCouponId(coupon.id);
                                    setTimeout(() => setCopiedCouponId(null), 2000);
                                  } catch {
                                    // ignore
                                  }
                                }}
                                className="inline-flex h-7 items-center gap-1 rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] px-2 text-[11px] font-semibold text-[#4A504A] hover:border-[#141614] hover:text-[#141614]"
                              >
                                {copiedCouponId === coupon.id ? (
                                  <Check className="h-3 w-3 text-[#0F4C3A]" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                WhatsApp
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelections(coupon.selections);
                                  setStake(coupon.stake);
                                }}
                                className="h-7 rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] px-2 text-[11px] font-semibold text-[#4A504A] hover:border-[#141614] hover:text-[#141614]"
                              >
                                Yükle
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCoupon(coupon.id)}
                                aria-label="Kuponu sil"
                                className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] text-[#767C74] hover:border-[#C8321E] hover:text-[#C8321E]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Right Paper Ticket Slip + Mobile Bottom Sheet */}
        <CouponStudio
          selections={selections}
          stake={stake}
          apiKey={apiKey}
          onChangeStake={setStake}
          onRemoveSelection={handleRemoveSelection}
          onClearAll={() => setSelections([])}
          onSaveCoupon={handleSaveCoupon}
          onOpenMatchById={(matchId) => {
            const found = matches.find((m) => m.id === matchId);
            if (found) setActiveMatch(found);
          }}
        />
      </main>

      {/* Broadsheet Colophon Footer */}
      <footer className="border-t-2 border-[#141614] bg-[#FCFBF7] py-3.5">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-2 px-3 sm:px-5 text-[11px] text-[#4A504A]">
          <span>
            18+ Sorumlu Oyun • İstatistiksel modeller kesin sonuç garanti etmez; bütçenizi aşmadan oynayın.
          </span>
          <span className="font-mono font-bold tracking-wider text-[#141614] tabular-nums">
            SAHA — İSTATİSTİKSEL İDDAA MASASI
          </span>
        </div>
      </footer>

      {/* Match Center Workstation Modal */}
      {activeMatch && (
        <MatchCenterModal
          match={activeMatch}
          apiKey={apiKey}
          selectedSelection={selectionMap.get(activeMatch.id)}
          onClose={() => setActiveMatch(null)}
          onTogglePick={handleTogglePick}
        />
      )}

      {/* Gemini API Key Settings Modal */}
      {apiKeyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141614]/65 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setApiKeyModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] p-4 shadow-[4px_4px_0_#141614]">
            <div className="flex items-center justify-between border-b border-[#D4CCBC] pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#0F4C3A]" />
                <h2 className="font-serif text-sm font-bold text-[#141614]">
                  AI API Anahtarı Ayarları
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setApiKeyModalOpen(false)}
                className="rounded-[2px] border border-[#141614] p-1 text-[#141614] hover:bg-[#141614] hover:text-[#FCFBF7]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 space-y-3">
              <p className="text-xs leading-relaxed text-[#4A504A]">
                İsteğe bağlı Gemini API anahtarı girersen AI Taktik Raporu ve Kupon Denetimi canlı model üzerinden çalışır. Boş bırakıldığında dahili istatistik motoru otomatik devrededir. Anahtar yalnızca tarayıcında saklanır.
              </p>
              <input
                type="password"
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="AIzaSy..."
                className="h-9 w-full rounded-[2px] border border-[#141614]/40 bg-[#FFFDF5] px-3 font-mono text-xs text-[#141614] placeholder-[#767C74] outline-none focus:border-[#0F4C3A]"
              />
              <div className="flex items-center justify-end gap-2 pt-1">
                {apiKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setApiKey('');
                      setApiKeyDraft('');
                      try {
                        window.localStorage.removeItem(API_KEY_STORAGE_KEY);
                      } catch {
                        // ignore
                      }
                      setApiKeyModalOpen(false);
                    }}
                    className="h-8 rounded-[2px] border border-[#C8321E] px-3 text-xs font-semibold text-[#C8321E] hover:bg-[#C8321E]/10"
                  >
                    Temizle
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveApiKey}
                  className="h-8 rounded-[2px] border-[1.5px] border-[#141614] bg-[#0F4C3A] px-3.5 text-xs font-bold text-[#FCFBF7] shadow-[2px_2px_0_#141614]"
                >
                  Kaydet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
