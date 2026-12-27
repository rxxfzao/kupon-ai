'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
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
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { analyzeCoupon } from '@/lib/analysis';
import { decodeCouponFromParam } from '@/lib/couponShare';
import { evaluateLegStatus } from '@/lib/liveTracker';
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
type SharpFilter = 'all' | 'dropping' | 'banko' | 'over25' | 'btts' | 'pro';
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
      <div className="flex h-44 flex-col items-center justify-center rounded-lg border border-[#1F2430] bg-[#101217] px-4 text-center">
        <TrendingUp className="h-5 w-5 text-[#5A6376]" />
        <div className="mt-2 text-sm font-bold text-[#F4F6FA]">
          Kasa Eğrisi İçin Sonuçlanmış Kupon Yok
        </div>
        <p className="mt-1 max-w-sm text-[11.5px] text-[#8E97A8]">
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
  const strokeColor = lastProfit >= 0 ? '#22C55E' : '#EF4444';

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
    <div className="rounded-lg border border-[#1F2430] bg-[#101217] p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-bold text-[#F4F6FA]">
          Kümülatif Kasa Eğrisi (Net Kâr / Zarar)
        </span>
        <span
          className={`font-mono text-xs font-bold tabular-nums ${
            lastProfit >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'
          }`}
        >
          {lastProfit >= 0 ? '+' : ''}
          {lastProfit.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} TL
        </span>
      </div>

      <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-2">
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
            stroke="#1F2430"
            strokeDasharray="3 3"
          />
          <line
            x1={padX}
            y1={zeroY}
            x2={width - padX}
            y2={zeroY}
            stroke="#2E3647"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />
          <line
            x1={padX}
            y1={height - padY}
            x2={width - padX}
            y2={height - padY}
            stroke="#1F2430"
            strokeDasharray="3 3"
          />

          {/* Axis Labels */}
          <text
            x={padX - 6}
            y={padY + 4}
            textAnchor="end"
            fill="#5A6376"
            fontSize="10"
            fontFamily="var(--font-jetbrains-mono), monospace"
          >
            {Math.round(maxVal)}
          </text>
          <text
            x={padX - 6}
            y={zeroY + 3}
            textAnchor="end"
            fill="#8E97A8"
            fontSize="10"
            fontWeight="600"
            fontFamily="var(--font-jetbrains-mono), monospace"
          >
            0
          </text>
          <text
            x={padX - 6}
            y={height - padY + 4}
            textAnchor="end"
            fill="#5A6376"
            fontSize="10"
            fontFamily="var(--font-jetbrains-mono), monospace"
          >
            {Math.round(minVal)}
          </text>

          {/* Area */}
          <path d={areaPath} fill={strokeColor} fillOpacity="0.14" />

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
              fill={p.delta < 0 ? '#EF4444' : strokeColor}
              stroke="#08090C"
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
  const [presetHorizon, setPresetHorizon] = useState<'today' | 'multi'>('multi');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);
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

  // Bankroll Ledger & Group Sync state
  const [savedCoupons, setSavedCoupons] = useState<SavedCoupon[]>([]);
  const [cloudEnabled, setCloudEnabled] = useState<boolean>(false);
  const [supabaseHelpOpen, setSupabaseHelpOpen] = useState<boolean>(false);
  const [sharedBanner, setSharedBanner] = useState<string | null>(null);
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState<
    'all' | SavedCoupon['status']
  >('all');
  const [ledgerAuthorFilter, setLedgerAuthorFilter] = useState<string>('all');
  const [copiedCouponId, setCopiedCouponId] = useState<string | null>(null);

  // Hydrate localStorage, check ?kupon= share URL, and check Supabase cloud sync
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

        // Load shared coupon from ?kupon=...
        const urlParams = new URLSearchParams(window.location.search);
        const kuponParam = urlParams.get('kupon');
        if (kuponParam) {
          const decoded = decodeCouponFromParam(kuponParam);
          if (decoded && decoded.s.length > 0) {
            setSelections(decoded.s);
            setStake(decoded.k);
            const totOdds = decoded.s.reduce((acc, s) => acc * s.odds, 1).toFixed(2);
            setSharedBanner(
              `Paylaşılan kupon yüklendi${decoded.a ? ` (${decoded.a})` : ''}: ${decoded.s.length} maç • ${totOdds} oran`
            );
            urlParams.delete('kupon');
            const cleanUrl =
              window.location.pathname +
              (urlParams.toString() ? `?${urlParams.toString()}` : '');
            window.history.replaceState({}, '', cleanUrl);
          }
        }
      } catch {
        // ignore localStorage/URL errors
      }
    }, 0);

    // Check optional Supabase cloud group sync
    fetch('/api/group-coupons', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.cloudEnabled) {
          setCloudEnabled(true);
          if (Array.isArray(data.coupons) && data.coupons.length > 0) {
            setSavedCoupons(data.coupons as SavedCoupon[]);
          }
        }
      })
      .catch(() => {
        // offline/local mode
      });

    // Auto-refresh live scores & finished status every 60s and when returning to tab
    const refreshLive = () => {
      fetch('/api/matches', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (Array.isArray(data?.matches)) {
            setMatches(data.matches as Match[]);
            setSource(data.source === 'live-espn' ? 'live-espn' : 'fallback');
            setFetchedAt(data.fetchedAt ?? new Date().toISOString());
          }
        })
        .catch(() => {});
    };
    const intervalId = window.setInterval(refreshLive, 60_000);
    const onVisChange = () => {
      if (document.visibilityState === 'visible') refreshLive();
    };
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      window.clearTimeout(timer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisChange);
    };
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
    if (cloudEnabled) {
      fetch('/api/group-coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCoupon),
      }).catch(() => {});
    }
  };

  const handleUpdateCouponStatus = (id: string, status: SavedCoupon['status']) => {
    persistCoupons(
      savedCoupons.map((c) => (c.id === id ? { ...c, status } : c))
    );
    if (cloudEnabled) {
      fetch('/api/group-coupons', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      }).catch(() => {});
    }
  };

  const handleDeleteCoupon = (id: string) => {
    persistCoupons(savedCoupons.filter((c) => c.id !== id));
    if (cloudEnabled) {
      fetch('/api/group-coupons', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      }).catch(() => {});
    }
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
      if (sharpFilter === 'dropping' && !(m.odds.biggestDrop && m.odds.biggestDrop.dropPct >= 4)) {
        return false;
      }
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

  // Live Precomputed Quick Presets (respects Bugün/2-3 Gün AND Karışık/Futbol/Basket sportFilter)
  const presetKits = useMemo(() => {
    const sportFiltered =
      sportFilter === 'all'
        ? matches
        : matches.filter((m) => m.sport === sportFilter);
    const upcomingPool = sportFiltered.filter((m) => m.status === 'upcoming');
    const horizonPool =
      presetHorizon === 'today'
        ? upcomingPool.filter((m) => getDayDiffFromToday(m.date) === 0)
        : upcomingPool;
    const sourcePool =
      presetHorizon === 'today'
        ? horizonPool
        : horizonPool.length >= 3
        ? horizonPool
        : sportFiltered;

    // 1) Düşük Risk (3M): Prioritize real-odds verified matches with high-hit-rate safe markets (MS 1/2, 1X/X2, 1.5Ü)
    const realVerified = sourcePool.filter((m) => !m.odds.isEstimated);
    const safePool = realVerified.length >= 3 ? realVerified : sourcePool;
    const banko3: CouponSelection[] = safePool
      .map((m) => {
        const safeRow =
          m.analysis.marketTable
            .filter(
              (r) =>
                (r.market.startsWith('MS 1') ||
                  r.market.startsWith('MS 2') ||
                  r.market.includes('Çifte Şans') ||
                  r.market === '1.5 Üst') &&
                !r.market.includes('&') &&
                r.odds >= 1.2 &&
                r.odds <= 1.72 &&
                r.probability >= 64
            )
            .sort((a, b) => b.probability - a.probability)[0] ?? m.analysis.bestPick;
        return { match: m, pick: safeRow };
      })
      .sort((a, b) => b.pick.probability - a.pick.probability)
      .slice(0, 3)
      .map(({ match: m, pick }) => ({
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

    // 2) Sadece 2.5 Üst (4M): Require strong consensus (real bookmaker over25 favored + high Dixon-Coles over25Prob)
    const gol3: CouponSelection[] = [...sourcePool]
      .filter((m) => m.sport === 'football' && typeof m.analysis.over25Prob === 'number')
      .sort((a, b) => {
        const scoreA =
          (a.analysis.over25Prob ?? 0) +
          (!a.odds.isEstimated && (a.odds.over25 ?? 2.2) <= 1.8 ? 8 : 0);
        const scoreB =
          (b.analysis.over25Prob ?? 0) +
          (!b.odds.isEstimated && (b.odds.over25 ?? 2.2) <= 1.8 ? 8 : 0);
        return scoreB - scoreA;
      })
      .slice(0, 4)
      .map((m) => {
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

    const high4: CouponSelection[] = sourcePool
      .map((m) => {
        const valuePick =
          m.analysis.marketTable.find(
            (r) => r.odds >= 1.85 && r.odds <= 3.1 && r.probability >= 36
          ) ?? m.analysis.bestPick;
        return { match: m, pick: valuePick };
      })
      .sort(
        (a, b) =>
          b.pick.valueEdge + b.pick.kellyUnit - (a.pick.valueEdge + a.pick.kellyUnit)
      )
      .slice(0, 4)
      .map(({ match: m, pick }) => ({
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

    const calcOdds = (arr: CouponSelection[]) =>
      arr.length ? Math.round(arr.reduce((acc, s) => acc * s.odds, 1) * 100) / 100 : 0;

    // Smart target-odds builder: picks highest-probability legs whose product lands near targetOdds
    const buildTargetOddsCoupon = (
      targetOdds: number,
      minLegs: number,
      maxLegs: number
    ): CouponSelection[] => {
      const picked: CouponSelection[] = [];
      const usedMatchIds = new Set<string>();
      let currentOdds = 1;

      // Per-match candidate markets with realistic odds & non-trivial probability
      const matchCandidates = sourcePool.map((m) => ({
        match: m,
        rows: m.analysis.marketTable.filter(
          (r) => r.odds >= 1.65 && r.odds <= 4.6 && r.probability >= 20
        ),
      }));

      for (let step = 0; step < maxLegs; step++) {
        const remainingSteps = Math.max(1, minLegs - step);
        const idealLegOdd = Math.pow(
          Math.max(1.5, targetOdds / currentOdds),
          1 / remainingSteps
        );

        let bestChoice: {
          match: Match;
          row: (typeof sourcePool)[number]['analysis']['marketTable'][number];
          score: number;
        } | null = null;

        for (const mc of matchCandidates) {
          if (usedMatchIds.has(mc.match.id)) continue;
          for (const r of mc.rows) {
            const dist = Math.abs(Math.log(r.odds / idealLegOdd));
            // Strongly prefer higher probability while staying close to idealLegOdd
            const score = r.probability * 1.15 - dist * 42 + r.valueEdge * 0.5;
            if (!bestChoice || score > bestChoice.score) {
              bestChoice = { match: mc.match, row: r, score };
            }
          }
        }

        if (!bestChoice) break;
        usedMatchIds.add(bestChoice.match.id);
        currentOdds *= bestChoice.row.odds;
        picked.push({
          matchId: bestChoice.match.id,
          matchName: `${bestChoice.match.homeTeam.shortName} - ${bestChoice.match.awayTeam.shortName}`,
          leagueName: bestChoice.match.leagueShortName,
          countryCode: bestChoice.match.countryCode,
          sport: bestChoice.match.sport,
          market: bestChoice.row.market,
          odds: bestChoice.row.odds,
          probability: bestChoice.row.probability,
          confidence: deriveConfidence(bestChoice.row.probability),
          matchDate: bestChoice.match.date,
        });

        if (picked.length >= minLegs && currentOdds >= targetOdds * 0.82) {
          break;
        }
      }
      return picked;
    };

    // 4) Sürpriz 5'li: Value upsets — high-odds MS X, 3.5 Üst, underdog MS 2
    const bomba5: CouponSelection[] = sourcePool
      .map((m) => {
        const upsetCandidates = m.analysis.marketTable.filter(
          (r) => r.odds >= 2.55 && r.odds <= 5.2 && r.probability >= 22
        );
        const bestUpset = upsetCandidates.sort(
          (a, b) =>
            b.probability * 0.65 +
            b.valueEdge * 1.4 -
            (a.probability * 0.65 + a.valueEdge * 1.4)
        )[0];
        return bestUpset ? { match: m, pick: bestUpset } : null;
      })
      .filter(
        (
          x
        ): x is {
          match: Match;
          pick: (typeof sourcePool)[number]['analysis']['marketTable'][number];
        } => x !== null
      )
      .sort((a, b) => b.pick.probability * b.pick.odds - a.pick.probability * a.pick.odds)
      .slice(0, 5)
      .map(({ match: m, pick }) => ({
        matchId: m.id,
        matchName: `${m.homeTeam.shortName} - ${m.awayTeam.shortName}`,
        leagueName: m.leagueShortName,
        countryCode: m.countryCode,
        sport: m.sport,
        market: pick.market,
        odds: pick.odds,
        probability: pick.probability,
        confidence: 'Sürpriz' as const,
        matchDate: m.date,
      }));

    // 5) 50'lik Kupon (~40–65 oran)
    const ellilik = buildTargetOddsCoupon(50, 4, 5);

    // 6) 100'lük Kupon (~85–135 oran)
    const yuzluk = buildTargetOddsCoupon(100, 5, 6);

    // 6) Çılgın Skor (500–1000+ oran): 2 Dixon-Coles exact scores + 3 high-octane surprises
    const footballOnly = sourcePool.filter(
      (m) => m.sport === 'football' && m.analysis.topScores.length > 0
    );
    const exactScoreLegs: CouponSelection[] = [...footballOnly]
      .sort(
        (a, b) =>
          (b.analysis.topScores[0]?.probability ?? 0) -
          (a.analysis.topScores[0]?.probability ?? 0)
      )
      .slice(0, 2)
      .map((m) => {
        const top = m.analysis.topScores[0];
        const prob = Math.max(4, Math.round(top.probability));
        const exactOdds = Math.max(
          4.5,
          Math.min(14.5, Math.round((100 / Math.max(5, top.probability)) * 0.86 * 100) / 100)
        );
        return {
          matchId: m.id,
          matchName: `${m.homeTeam.shortName} - ${m.awayTeam.shortName}`,
          leagueName: m.leagueShortName,
          countryCode: m.countryCode,
          sport: m.sport,
          market: `Skor ${top.score}`,
          odds: exactOdds,
          probability: prob,
          confidence: 'Sürpriz' as const,
          matchDate: m.date,
        };
      });

    const usedIds = new Set(exactScoreLegs.map((s) => s.matchId));
    const wildExtraLegs: CouponSelection[] = sourcePool
      .filter((m) => !usedIds.has(m.id))
      .map((m) => {
        const wildPick =
          m.analysis.marketTable.find(
            (r) => r.odds >= 2.75 && r.odds <= 5.5 && r.probability >= 20
          ) ??
          m.analysis.marketTable
            .filter((r) => r.odds >= 2.1)
            .sort((a, b) => b.odds - a.odds)[0];
        return wildPick ? { match: m, pick: wildPick } : null;
      })
      .filter((x): x is { match: Match; pick: (typeof sourcePool)[number]['analysis']['marketTable'][number] } => x !== null)
      .slice(0, 3)
      .map(({ match: m, pick }) => ({
        matchId: m.id,
        matchName: `${m.homeTeam.shortName} - ${m.awayTeam.shortName}`,
        leagueName: m.leagueShortName,
        countryCode: m.countryCode,
        sport: m.sport,
        market: pick.market,
        odds: pick.odds,
        probability: pick.probability,
        confidence: 'Sürpriz' as const,
        matchDate: m.date,
      }));

    const cilgin5 = [...exactScoreLegs, ...wildExtraLegs];

    return {
      banko3: { picks: banko3, totalOdds: calcOdds(banko3) },
      gol3: { picks: gol3, totalOdds: calcOdds(gol3) },
      high4: { picks: high4, totalOdds: calcOdds(high4) },
      bomba5: { picks: bomba5, totalOdds: calcOdds(bomba5) },
      ellilik: { picks: ellilik, totalOdds: calcOdds(ellilik) },
      yuzluk: { picks: yuzluk, totalOdds: calcOdds(yuzluk) },
      cilgin5: { picks: cilgin5, totalOdds: calcOdds(cilgin5) },
    };
  }, [matches, presetHorizon, sportFilter]);

  const activePreset = useMemo(() => {
    if (selections.length === 0) return null;
    const sig = (arr: CouponSelection[]) =>
      arr.map((s) => `${s.matchId}:${s.market}`).sort().join('|');
    const cur = sig(selections);
    if (cur === sig(presetKits.banko3.picks)) return 'banko3';
    if (cur === sig(presetKits.gol3.picks)) return 'gol3';
    if (cur === sig(presetKits.high4.picks)) return 'high4';
    if (cur === sig(presetKits.bomba5.picks)) return 'bomba5';
    if (cur === sig(presetKits.ellilik.picks)) return 'ellilik';
    if (cur === sig(presetKits.yuzluk.picks)) return 'yuzluk';
    if (cur === sig(presetKits.cilgin5.picks)) return 'cilgin5';
    return null;
  }, [selections, presetKits]);

  const applyPreset = (
    preset: 'banko3' | 'gol3' | 'high4' | 'bomba5' | 'ellilik' | 'yuzluk' | 'cilgin5'
  ) => {
    const picks = presetKits[preset].picks;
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

  // Live match lookup map for Saved Coupon live leg tracking
  const liveMatchMap = useMemo(() => {
    const map = new Map<string, Match>();
    for (const m of matches) map.set(m.id, m);
    return map;
  }, [matches]);

  // Friend Group Leaderboard aggregated by author
  const groupLeaderboard = useMemo(() => {
    const map = new Map<
      string,
      {
        author: string;
        total: number;
        won: number;
        lost: number;
        staked: number;
        net: number;
      }
    >();

    for (const c of savedCoupons) {
      const key = c.author || 'Anonim';
      const entry = map.get(key) ?? {
        author: key,
        total: 0,
        won: 0,
        lost: 0,
        staked: 0,
        net: 0,
      };
      entry.total++;
      if (c.status === 'tuttu') {
        entry.won++;
        entry.staked += c.stake;
        entry.net += c.stake * c.totalOdds - c.stake;
      } else if (c.status === 'yattı') {
        entry.lost++;
        entry.staked += c.stake;
        entry.net -= c.stake;
      }
      map.set(key, entry);
    }

    return Array.from(map.values())
      .map((e) => {
        const settled = e.won + e.lost;
        return {
          ...e,
          net: Math.round(e.net),
          winRate: settled > 0 ? Math.round((e.won / settled) * 100) : 0,
          roi: e.staked > 0 ? Math.round((e.net / e.staked) * 1000) / 10 : 0,
        };
      })
      .sort((a, b) => b.net - a.net || b.won - a.won);
  }, [savedCoupons]);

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

  const dateFilterItems: Array<{ id: DateFilter; label: string; count: number }> = [
    { id: 'all', label: 'Tümü', count: dateCounts.all },
    { id: 'live', label: 'Canlı', count: dateCounts.live },
    { id: 'today', label: 'Bugün', count: dateCounts.today },
    { id: 'tomorrow', label: 'Yarın', count: dateCounts.tomorrow },
    { id: 'plus2', label: '+2 Gün', count: dateCounts.plus2 },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#08090C] text-[#F4F6FA]">
      {/* 52px Sticky Dark Terminal Top Bar */}
      <header className="sticky top-0 z-40 h-[52px] border-b border-[#1F2430] bg-[#08090C]/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1480px] items-center justify-between gap-3 px-3 sm:px-5">
          {/* Brand + Live Status */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-base font-extrabold tracking-tight text-[#F4F6FA]">
                KUPON
              </span>
              <span className="rounded bg-[#22C55E] px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#08090C]">
                PRO
              </span>
            </div>

            <span className="hidden sm:inline-block h-4 w-[1px] bg-[#1F2430]" />

            <div className="hidden sm:flex items-center gap-2 font-mono text-[11px] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    dateCounts.live > 0
                      ? 'bg-[#EF4444] animate-live-dot'
                      : source === 'live-espn'
                      ? 'bg-[#22C55E]'
                      : 'bg-[#F59E0B]'
                  }`}
                />
                <span className="font-semibold text-[#F4F6FA]">
                  {matches.length} Maç
                </span>
              </span>
              {dateCounts.live > 0 && (
                <span className="rounded border border-[#EF4444]/35 bg-[#EF4444]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#EF4444]">
                  {dateCounts.live} CANLI
                </span>
              )}
              <span className="hidden xl:inline text-[#5A6376]">
                • {formatShortTime(fetchedAt)}
              </span>
            </div>
          </div>

          {/* Center Desktop Date Filter Strip */}
          <div className="hidden lg:flex items-center gap-1 rounded-md border border-[#1F2430] bg-[#101217] p-0.5">
            {dateFilterItems.map((d) => {
              const active = dateFilter === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setDateFilter(d.id);
                    if (activeView !== 'bulletin') setActiveView('bulletin');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#161922] text-[#F4F6FA] ring-1 ring-[#2E3647]'
                      : 'text-[#8E97A8] hover:text-[#F4F6FA]'
                  }`}
                >
                  {d.id === 'live' && d.count > 0 && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444] animate-live-dot" />
                  )}
                  <span>{d.label}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-[#22C55E]' : 'text-[#5A6376]'
                    }`}
                  >
                    {d.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              title="Bülteni yenile"
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[#1F2430] bg-[#101217] px-2.5 text-xs font-semibold text-[#8E97A8] transition-colors hover:border-[#2E3647] hover:bg-[#161922] hover:text-[#F4F6FA] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#22C55E]' : ''}`}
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
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[#1F2430] bg-[#101217] px-2.5 text-xs font-semibold text-[#8E97A8] transition-colors hover:border-[#2E3647] hover:bg-[#161922] hover:text-[#F4F6FA]"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#22C55E]" />
              <span className="hidden sm:inline">AI Anahtar</span>
              {apiKey && <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />}
            </button>
          </div>
        </div>
      </header>

      {/* 4-View Dark Navigation Bar + Stacked Non-Overlapping Mobile Date Strip */}
      <nav className="sticky top-[52px] z-30 border-b border-[#1F2430] bg-[#101217]/95 backdrop-blur-md">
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
                      ? 'text-[#22C55E]'
                      : 'text-[#8E97A8] hover:text-[#F4F6FA]'
                  }`}
                >
                  <span className={active ? 'text-[#22C55E]' : 'text-[#5A6376]'}>
                    {tab.icon}
                  </span>
                  {tab.label}
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span className="rounded border border-[#1F2430] bg-[#08090C] px-1.5 py-[0.5px] font-mono text-[10px] font-bold text-[#F4F6FA] tabular-nums">
                      {tab.badge}
                    </span>
                  )}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#22C55E]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Date Strip (separate stacked row < lg so it never overlaps tabs) */}
        <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto border-t border-[#1F2430] bg-[#08090C] px-3 py-1.5 no-scrollbar">
          {dateFilterItems.map((d) => {
            const active = dateFilter === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setDateFilter(d.id);
                  if (activeView !== 'bulletin') setActiveView('bulletin');
                }}
                className={`inline-flex shrink-0 items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'border-[#22C55E] bg-[#22C55E] text-[#08090C]'
                    : 'border-[#1F2430] bg-[#101217] text-[#8E97A8]'
                }`}
              >
                {d.id === 'live' && d.count > 0 && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full animate-live-dot ${
                      active ? 'bg-[#08090C]' : 'bg-[#EF4444]'
                    }`}
                  />
                )}
                <span>{d.label}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active ? 'text-[#08090C]/75' : 'text-[#5A6376]'
                  }`}
                >
                  {d.count}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content + Sticky Dark Coupon Studio */}
      <main className="mx-auto flex w-full max-w-[1480px] flex-1 items-start gap-5 px-3 pb-24 pt-4 sm:px-5 lg:pb-10">
        <div className="min-w-0 flex-1 space-y-3.5">
          {/* Shared Coupon Loaded Toast */}
          {sharedBanner && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/10 px-3.5 py-2.5 text-xs text-[#F4F6FA]">
              <span className="font-semibold text-[#22C55E]">{sharedBanner}</span>
              <button
                type="button"
                onClick={() => setSharedBanner(null)}
                className="text-[#8E97A8] hover:text-white cursor-pointer"
                aria-label="Kapat"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {/* ============================================================== */}
          {/* VIEW 1: BÜLTEN */}
          {/* ============================================================== */}
          {activeView === 'bulletin' && (
            <>
              {/* Compact Control Bar: Search, Sport Toggle, Quick Presets */}
              <div className="flex flex-col gap-2.5 rounded-lg border border-[#232A3A] bg-[#121620] p-2.5">
                <div className="flex items-center gap-2">
                  {/* Search */}
                  <div className="relative flex-1 min-w-0 sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E97A8]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Takım veya lig ara..."
                      className="h-9 sm:h-8 w-full rounded border border-[#262E40] bg-[#0B0E14] pl-8 pr-7 text-xs text-[#F8FAFC] placeholder-[#7C879C] outline-none focus:border-[#22C55E]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8E97A8] hover:text-[#F4F6FA]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Mobile Filter Drawer Toggle (< lg) */}
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen((v) => !v)}
                    className={`inline-flex lg:hidden h-9 shrink-0 items-center gap-1.5 rounded border px-3 text-xs font-semibold transition-colors ${
                      mobileFiltersOpen ||
                      sportFilter !== 'all' ||
                      sharpFilter !== 'all' ||
                      leagueFilter !== 'all'
                        ? 'border-[#22C55E]/60 bg-[#22C55E]/15 text-[#4ADE80]'
                        : 'border-[#262E40] bg-[#1B2231] text-[#E2E8F0]'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Filtre
                  </button>

                  {/* Desktop Sport Segmented Toggle (Karışık / Sadece Futbol / Sadece Basket) */}
                  <div className="hidden lg:flex items-center rounded border border-[#1F2430] bg-[#08090C] p-0.5">
                    {(
                      [
                        { id: 'all', label: 'Karışık' },
                        { id: 'football', label: 'Sadece Futbol' },
                        { id: 'basketball', label: 'Sadece Basket' },
                      ] as Array<{ id: SportFilter; label: string }>
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSportFilter(s.id);
                          setLeagueFilter('all');
                        }}
                        className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          sportFilter === s.id
                            ? 'bg-[#22C55E] text-[#08090C]'
                            : 'text-[#8E97A8] hover:text-[#F4F6FA]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Odds Quick-Slip Presets — single-line horizontal scroll on mobile, wrap on desktop */}
                <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 no-scrollbar">
                  {/* Mobile Sport Switch right in the bar (Karışık / Futbol / Basket) */}
                  <div className="inline-flex lg:hidden h-8 shrink-0 items-center rounded border border-[#262E40] bg-[#08090C] p-0.5">
                    {(
                      [
                        { id: 'all', label: 'Karışık' },
                        { id: 'football', label: 'Futbol' },
                        { id: 'basketball', label: 'Basket' },
                      ] as Array<{ id: SportFilter; label: string }>
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSportFilter(s.id);
                          setLeagueFilter('all');
                        }}
                        className={`h-full rounded px-2 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                          sportFilter === s.id
                            ? 'bg-[#22C55E] text-[#08090C]'
                            : 'text-[#8E97A8]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  {/* Horizon Switch: Sadece Bugün vs 2-3 Gün */}
                  <div className="inline-flex h-8 shrink-0 items-center rounded border border-[#262E40] bg-[#08090C] p-0.5">
                    <button
                      type="button"
                      onClick={() => setPresetHorizon('today')}
                      className={`h-full rounded px-2 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                        presetHorizon === 'today'
                          ? 'bg-[#22C55E] text-[#08090C]'
                          : 'text-[#8E97A8] hover:text-[#F4F6FA]'
                      }`}
                    >
                      Bugün
                    </button>
                    <button
                      type="button"
                      onClick={() => setPresetHorizon('multi')}
                      className={`h-full rounded px-2 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                        presetHorizon === 'multi'
                          ? 'bg-[#1F2430] text-[#F4F6FA]'
                          : 'text-[#8E97A8] hover:text-[#F4F6FA]'
                      }`}
                    >
                      2–3 Gün
                    </button>
                  </div>

                  {(
                    [
                      {
                        id: 'banko3' as const,
                        label: 'Düşük Risk',
                        count: presetKits.banko3.picks.length,
                        odds: presetKits.banko3.totalOdds,
                        bar: 'bg-[#22C55E]',
                        oddText: 'text-[#22C55E]',
                        activeRing: 'border-[#22C55E]/60 bg-[#141920]',
                      },
                      {
                        id: 'gol3' as const,
                        label: 'Sadece 2.5 Üst',
                        count: presetKits.gol3.picks.length,
                        odds: presetKits.gol3.totalOdds,
                        bar: 'bg-[#38BDF8]',
                        oddText: 'text-[#38BDF8]',
                        activeRing: 'border-[#38BDF8]/60 bg-[#141920]',
                      },
                      {
                        id: 'high4' as const,
                        label: 'Yüksek Oran',
                        count: presetKits.high4.picks.length,
                        odds: presetKits.high4.totalOdds,
                        bar: 'bg-[#F59E0B]',
                        oddText: 'text-[#F59E0B]',
                        activeRing: 'border-[#F59E0B]/60 bg-[#141920]',
                      },
                      {
                        id: 'ellilik' as const,
                        label: "50'lik",
                        count: presetKits.ellilik.picks.length,
                        odds: presetKits.ellilik.totalOdds,
                        bar: 'bg-[#F97316]',
                        oddText: 'text-[#FB923C]',
                        activeRing: 'border-[#F97316]/60 bg-[#141920]',
                      },
                      {
                        id: 'yuzluk' as const,
                        label: "100'lük",
                        count: presetKits.yuzluk.picks.length,
                        odds: presetKits.yuzluk.totalOdds,
                        bar: 'bg-[#EF4444]',
                        oddText: 'text-[#EF4444]',
                        activeRing: 'border-[#EF4444]/60 bg-[#141920]',
                      },
                      {
                        id: 'bomba5' as const,
                        label: 'Sürpriz',
                        count: presetKits.bomba5.picks.length,
                        odds: presetKits.bomba5.totalOdds,
                        bar: 'bg-[#EC4899]',
                        oddText: 'text-[#F472B6]',
                        activeRing: 'border-[#EC4899]/60 bg-[#141920]',
                      },
                      {
                        id: 'cilgin5' as const,
                        label: 'Çılgın Skor',
                        count: presetKits.cilgin5.picks.length,
                        odds: presetKits.cilgin5.totalOdds,
                        bar: 'bg-[#A855F7]',
                        oddText: 'text-[#C084FC]',
                        activeRing: 'border-[#A855F7]/60 bg-[#141920]',
                      },
                    ]
                  ).map((item) => {
                    const isActive = activePreset === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => applyPreset(item.id)}
                        disabled={item.count === 0}
                        className={`group relative inline-flex h-8 shrink-0 items-center gap-2 overflow-hidden rounded border pl-3 pr-2.5 text-left transition-all cursor-pointer disabled:opacity-40 ${
                          isActive
                            ? item.activeRing
                            : 'border-[#262E40] bg-[#161C28] sm:border-[#1F2430] sm:bg-[#0B0D12] hover:border-[#2E3647] hover:bg-[#131720]'
                        }`}
                      >
                        <span
                          className={`absolute bottom-1 left-0 top-1 w-[2.5px] rounded-r ${item.bar} transition-opacity ${
                            isActive ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'
                          }`}
                        />
                        <span className="text-[11px] font-medium text-[#D6DCE8] group-hover:text-white">
                          {item.label}
                        </span>
                        <span className="font-mono text-[10px] text-[#5A6376] tabular-nums">
                          {item.count}M
                        </span>
                        {item.odds > 0 && (
                          <span
                            className={`rounded bg-[#08090C] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${item.oddText}`}
                          >
                            {item.odds.toFixed(2)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Sharp Filters + League Pills (collapsible on mobile, always visible on desktop) */}
              <div
                className={`space-y-2.5 ${
                  mobileFiltersOpen
                    ? 'block rounded-lg border border-[#232A3A] bg-[#121620] p-3 lg:border-0 lg:bg-transparent lg:p-0'
                    : 'hidden lg:block'
                }`}
              >
                {/* Mobile-only Sport Switch inside Filter Drawer */}
                <div className="flex lg:hidden items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Tüm Sporlar' },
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
                      className={`flex-1 rounded border py-1.5 text-xs font-semibold transition-colors ${
                        sportFilter === s.id
                          ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#4ADE80]'
                          : 'border-[#262E40] bg-[#1B2231] text-[#CBD5E1]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#5A6376] mr-1">
                    <SlidersHorizontal className="h-3 w-3" />
                    Filtre:
                  </span>
                  {(
                    [
                      { id: 'all', label: 'Tümü' },
                      { id: 'dropping', label: 'Oranı Düşenler' },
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
                      className={`rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        sharpFilter === f.id
                          ? 'border-[#22C55E] bg-[#22C55E] text-[#08090C]'
                          : 'border-[#1F2430] bg-[#101217] text-[#8E97A8] hover:border-[#2E3647] hover:text-[#F4F6FA]'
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
                      className={`shrink-0 rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        leagueFilter === 'all'
                          ? 'border-[#2E3647] bg-[#161922] text-[#F4F6FA]'
                          : 'border-[#1F2430] bg-[#101217] text-[#8E97A8] hover:border-[#2E3647]'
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
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          leagueFilter === lg.id
                            ? 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#22C55E]'
                            : 'border-[#1F2430] bg-[#101217] text-[#8E97A8] hover:border-[#2E3647] hover:text-[#F4F6FA]'
                        }`}
                      >
                        <span className="font-mono text-[9.5px] font-bold text-[#5A6376]">
                          {lg.countryCode}
                        </span>
                        <span>{lg.shortName}</span>
                        <span className="font-mono text-[10px] text-[#5A6376] tabular-nums">
                          {lg.count}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* League Groups */}
              {groupedLeagues.length === 0 ? (
                <div className="rounded-lg border border-[#1F2430] bg-[#101217] px-6 py-12 text-center">
                  <div className="text-base font-bold text-[#F4F6FA]">
                    Filtrelerle Eşleşen Maç Bulunamadı
                  </div>
                  <p className="mt-1 text-xs text-[#8E97A8]">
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
                    className="mt-3 rounded bg-[#22C55E] px-3.5 py-1.5 text-xs font-bold text-[#08090C] hover:bg-[#22C55E]/90"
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
                        className="overflow-hidden rounded-lg border border-[#1F2430] bg-[#101217]"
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
                          className="flex w-full items-center justify-between gap-2 border-b border-[#1F2430] bg-[#161922]/80 px-3 py-2 text-left transition-colors hover:bg-[#161922]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isCollapsed ? (
                              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8E97A8]" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8E97A8]" />
                            )}
                            <span className="rounded border border-[#2E3647] bg-[#08090C] px-1.5 py-[0.5px] font-mono text-[10px] font-bold text-[#8E97A8]">
                              {group.countryCode}
                            </span>
                            <span className="truncate text-xs font-bold text-[#F4F6FA]">
                              {group.leagueName}
                            </span>
                            <span className="rounded border border-[#1F2430] bg-[#08090C] px-1.5 py-[0.5px] font-mono text-[10px] font-semibold text-[#5A6376] tabular-nums">
                              {group.matches.length}
                            </span>
                          </div>

                          {/* Desktop Column Alignment Hints — matches MatchRow xl grid */}
                          {!isCollapsed && (
                            <div className="hidden xl:grid xl:grid-cols-[66px_242px_102px_58px] items-center gap-1.5 text-center font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#5A6376]">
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
                          <div className="divide-y divide-[#1F2430]">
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
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#1F2430] bg-[#101217] p-3">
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
                      className={`rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        scannerCategory === cat.id
                          ? 'border-[#22C55E] bg-[#22C55E] text-[#08090C]'
                          : 'border-[#1F2430] bg-[#08090C] text-[#8E97A8] hover:border-[#2E3647] hover:text-[#F4F6FA]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#5A6376]">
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
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold transition-colors ${
                        scannerSort === s.id
                          ? 'border-[#2E3647] bg-[#161922] text-[#F4F6FA]'
                          : 'border-[#1F2430] bg-[#08090C] text-[#8E97A8] hover:border-[#2E3647]'
                      }`}
                    >
                      {s.label}
                      {scannerSort === s.id && (
                        <ArrowDownUp className="h-3 w-3 text-[#22C55E]" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sortable Opportunities Table */}
              <div className="overflow-hidden rounded-lg border border-[#1F2430] bg-[#101217]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#1F2430] bg-[#161922] font-mono text-[10px] font-bold uppercase tracking-wider text-[#5A6376]">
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
                    <tbody className="divide-y divide-[#1F2430]">
                      {scannerRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="px-4 py-10 text-center text-xs text-[#5A6376]"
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
                              className="transition-colors hover:bg-[#161922]/60"
                            >
                              <td className="px-3.5 py-2.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded border border-[#1F2430] bg-[#08090C] px-1 py-[0.5px] font-mono text-[9px] font-bold text-[#8E97A8]">
                                    {item.match.countryCode}
                                  </span>
                                  <span className="text-[10.5px] font-medium text-[#5A6376]">
                                    {item.match.leagueShortName}
                                  </span>
                                  <span className="text-[#5A6376]">•</span>
                                  <span
                                    className={`font-mono text-[10.5px] font-bold tabular-nums ${
                                      item.match.status === 'live'
                                        ? 'text-[#EF4444]'
                                        : 'text-[#8E97A8]'
                                    }`}
                                  >
                                    {formatExplicitMatchTime(item.match)}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveMatch(item.match)}
                                  className="mt-0.5 text-left text-xs font-semibold text-[#F4F6FA] hover:text-[#22C55E] transition-colors"
                                >
                                  {item.match.homeTeam.name} - {item.match.awayTeam.name}
                                </button>
                              </td>

                              <td className="px-2.5 py-2.5">
                                <span
                                  className={`inline-block rounded border px-2 py-0.5 text-[11px] font-bold ${
                                    item.category === 'banko'
                                      ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]'
                                      : item.category === 'over25'
                                      ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]'
                                      : item.category === 'btts'
                                      ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
                                      : 'border-[#2E3647] bg-[#161922] text-[#F4F6FA]'
                                  }`}
                                >
                                  {item.market}
                                </span>
                              </td>

                              <td className="px-2.5 py-2.5 text-right font-mono font-bold text-[#F4F6FA] tabular-nums">
                                %{item.probability}
                              </td>

                              <td className="px-2.5 py-2.5 text-right font-mono text-[#8E97A8] tabular-nums">
                                {item.xgTotal > 0 ? item.xgTotal.toFixed(2) : '—'}
                              </td>

                              <td className="px-2.5 py-2.5 text-right font-mono font-bold text-[#F4F6FA] tabular-nums">
                                {item.odds.toFixed(2)}
                              </td>

                              <td
                                className={`px-2.5 py-2.5 text-right font-mono font-bold tabular-nums ${
                                  item.valueEdge > 0
                                    ? 'text-[#22C55E]'
                                    : item.valueEdge < -4
                                    ? 'text-[#EF4444]'
                                    : 'text-[#5A6376]'
                                }`}
                              >
                                {item.valueEdge > 0 ? '+' : ''}
                                {item.valueEdge.toFixed(1)}%
                              </td>

                              <td className="px-2.5 py-2.5 text-right font-mono font-semibold text-[#F59E0B] tabular-nums">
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
                                    className={`rounded border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                      isSelected
                                        ? 'border-[#22C55E] bg-[#22C55E] text-[#08090C]'
                                        : 'border-[#2E3647] bg-[#08090C] text-[#F4F6FA] hover:border-[#22C55E] hover:text-[#22C55E]'
                                    }`}
                                  >
                                    {isSelected ? 'Eklendi' : 'Ekle'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setActiveMatch(item.match)}
                                    className="rounded border border-[#1F2430] bg-[#08090C] px-2 py-1 text-[11px] font-semibold text-[#8E97A8] hover:border-[#2E3647] hover:text-[#F4F6FA]"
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
                    className="flex flex-col justify-between rounded-lg border border-[#1F2430] bg-[#101217] overflow-hidden"
                  >
                    {/* Card Header */}
                    <div className="flex items-center justify-between gap-2 border-b border-[#1F2430] bg-[#161922] px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="rounded border border-[#2E3647] bg-[#08090C] px-1.5 py-[0.5px] font-mono text-[10px] font-bold text-[#8E97A8]">
                          {m.countryCode}
                        </span>
                        <span className="truncate text-xs font-bold text-[#F4F6FA]">
                          {m.leagueName}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums ${
                            m.status === 'live'
                              ? 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]'
                              : 'border-[#1F2430] bg-[#08090C] text-[#8E97A8]'
                          }`}
                        >
                          {formatExplicitMatchTime(m)}
                        </span>
                      </div>
                      <span className="shrink-0 rounded border border-[#22C55E]/40 bg-[#22C55E]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#22C55E] tabular-nums">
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
                            <span className="truncate text-sm font-bold text-[#F4F6FA]">
                              {m.homeTeam.name}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            {m.homeTeam.standing && (
                              <span className="rounded border border-[#1F2430] bg-[#08090C] px-1 font-mono text-[10px] font-bold text-[#8E97A8] tabular-nums">
                                #{m.homeTeam.standing.rank}
                              </span>
                            )}
                            <span className="inline-flex gap-1">
                              {parseFormDots(m.homeTeam.form).map((r, i) => (
                                <span
                                  key={i}
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    r === 'W'
                                      ? 'bg-[#22C55E]'
                                      : r === 'D'
                                      ? 'bg-[#F59E0B]'
                                      : 'bg-[#EF4444]'
                                  }`}
                                />
                              ))}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-md border border-[#1F2430] bg-[#08090C] px-3 py-1.5 text-center">
                          <div className="font-mono text-base font-bold text-[#F4F6FA] tabular-nums">
                            {m.analysis.predictedScore}
                          </div>
                          <div className="font-mono text-[10px] font-semibold text-[#22C55E] tabular-nums">
                            {xgTotal > 0 ? `${xgTotal.toFixed(2)} xG` : m.odds.totalLine ? `Barem ${m.odds.totalLine}` : 'Proj.'}
                          </div>
                        </div>

                        <div className="min-w-0 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <span className="truncate text-sm font-bold text-[#F4F6FA]">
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
                                      ? 'bg-[#22C55E]'
                                      : r === 'D'
                                      ? 'bg-[#F59E0B]'
                                      : 'bg-[#EF4444]'
                                  }`}
                                />
                              ))}
                            </span>
                            {m.awayTeam.standing && (
                              <span className="rounded border border-[#1F2430] bg-[#08090C] px-1 font-mono text-[10px] font-bold text-[#8E97A8] tabular-nums">
                                #{m.awayTeam.standing.rank}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Side-by-Side Attack / Defense + xG Gauge */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-2.5 space-y-2">
                          <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase text-[#8E97A8]">
                            <span>{isStandingBased ? 'Hücum İndeksi' : 'Galibiyet %'}</span>
                            <span className="tabular-nums">
                              <span className="font-bold text-[#22C55E]">{homeAtk}</span> /{' '}
                              <span className="font-bold text-[#38BDF8]">{awayAtk}</span>
                            </span>
                          </div>
                          <div className="flex h-1.5 gap-1">
                            <div className="flex-1 overflow-hidden rounded-full bg-[#1F2430]">
                              <div
                                className="h-full bg-[#22C55E]"
                                style={{
                                  width: `${Math.min(100, (homeAtk / (isStandingBased ? 150 : 100)) * 100)}%`,
                                }}
                              />
                            </div>
                            <div className="flex-1 overflow-hidden rounded-full bg-[#1F2430]">
                              <div
                                className="h-full bg-[#38BDF8]"
                                style={{
                                  width: `${Math.min(100, (awayAtk / (isStandingBased ? 150 : 100)) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase text-[#8E97A8]">
                            <span>{isStandingBased ? 'Savunma İndeksi' : 'Model MS %'}</span>
                            <span className="tabular-nums">
                              <span className="font-bold text-[#22C55E]">{homeDef}</span> /{' '}
                              <span className="font-bold text-[#38BDF8]">{awayDef}</span>
                            </span>
                          </div>
                          <div className="flex h-1.5 gap-1">
                            <div className="flex-1 overflow-hidden rounded-full bg-[#1F2430]">
                              <div
                                className="h-full bg-[#22C55E]"
                                style={{
                                  width: `${Math.min(100, (homeDef / (isStandingBased ? 150 : 100)) * 100)}%`,
                                }}
                              />
                            </div>
                            <div className="flex-1 overflow-hidden rounded-full bg-[#1F2430]">
                              <div
                                className="h-full bg-[#38BDF8]"
                                style={{
                                  width: `${Math.min(100, (awayDef / (isStandingBased ? 150 : 100)) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* xG Gauge + Top 3 Scores */}
                        <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-2.5 flex flex-col justify-between gap-2">
                          <div>
                            <div className="mb-1 flex items-center justify-between font-mono text-[10px] font-semibold uppercase text-[#8E97A8]">
                              <span>xG Paylaşımı</span>
                              <span className="font-bold text-[#F4F6FA] tabular-nums">
                                {xgTotal > 0
                                  ? `${xgHome.toFixed(2)} - ${xgAway.toFixed(2)}`
                                  : `%${m.analysis.homeWinProb} - %${m.analysis.awayWinProb}`}
                              </span>
                            </div>
                            <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#1F2430]">
                              <div
                                className="h-full bg-[#22C55E]"
                                style={{
                                  width: `${xgTotal > 0 ? xgHomePct : m.analysis.homeWinProb}%`,
                                }}
                              />
                              <div
                                className="h-full bg-[#38BDF8]"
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
                                className="rounded border border-[#1F2430] bg-[#101217] px-2 py-0.5 font-mono text-[10px] font-bold text-[#F4F6FA] tabular-nums"
                              >
                                {s.score}{' '}
                                <span className="font-normal text-[#5A6376]">
                                  %{s.probability.toFixed(0)}
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Best Pick + Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1F2430] pt-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded border border-[#22C55E]/40 bg-[#22C55E]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#22C55E]">
                              {m.analysis.bestPick.confidence}
                            </span>
                            <span className="text-xs font-bold text-[#F4F6FA]">
                              {m.analysis.bestPick.market}
                            </span>
                            <span className="font-mono text-xs font-bold text-[#22C55E] tabular-nums">
                              {m.analysis.bestPick.odds.toFixed(2)}
                            </span>
                            <span className="font-mono text-[11px] text-[#5A6376] tabular-nums">
                              (%{m.analysis.bestPick.probability})
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-1 text-[11px] text-[#8E97A8]">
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
                            className={`h-8 rounded border px-3 text-xs font-bold transition-colors ${
                              isSelected
                                ? 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#22C55E]'
                                : 'border-[#22C55E] bg-[#22C55E] text-[#08090C] hover:bg-[#22C55E]/90'
                            }`}
                          >
                            {isSelected ? 'Kuponda' : 'Kupona Ekle'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveMatch(m)}
                            className="h-8 rounded border border-[#1F2430] bg-[#08090C] px-3 text-xs font-semibold text-[#8E97A8] hover:border-[#2E3647] hover:bg-[#161922] hover:text-[#F4F6FA]"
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
                <div className="rounded-lg border border-[#1F2430] bg-[#101217] p-3.5">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5A6376]">
                    Net Kâr / Zarar
                  </div>
                  <div
                    className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                      bankrollStats.netProfit > 0
                        ? 'text-[#22C55E]'
                        : bankrollStats.netProfit < 0
                        ? 'text-[#EF4444]'
                        : 'text-[#F4F6FA]'
                    }`}
                  >
                    {bankrollStats.netProfit > 0 ? '+' : ''}
                    {bankrollStats.netProfit.toLocaleString('tr-TR', {
                      maximumFractionDigits: 0,
                    })}{' '}
                    TL
                  </div>
                </div>

                <div className="rounded-lg border border-[#1F2430] bg-[#101217] p-3.5">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5A6376]">
                    Başarı Oranı
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[#F4F6FA] tabular-nums">
                    %{bankrollStats.winRate}
                    <span className="ml-1.5 text-xs font-normal text-[#5A6376]">
                      ({bankrollStats.wonCount}/{bankrollStats.settledCount})
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-[#1F2430] bg-[#101217] p-3.5">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5A6376]">
                    Toplam ROI
                  </div>
                  <div
                    className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                      bankrollStats.roi > 0
                        ? 'text-[#22C55E]'
                        : bankrollStats.roi < 0
                        ? 'text-[#EF4444]'
                        : 'text-[#F4F6FA]'
                    }`}
                  >
                    {bankrollStats.roi > 0 ? '+' : ''}
                    {bankrollStats.roi.toFixed(1)}%
                  </div>
                </div>

                <div className="rounded-lg border border-[#1F2430] bg-[#101217] p-3.5">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5A6376]">
                    Kayıtlı Kupon
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[#F4F6FA] tabular-nums">
                    {bankrollStats.totalCount}
                    <span className="ml-1.5 text-xs font-semibold text-[#F59E0B]">
                      ({bankrollStats.pendingCount} bekliyor)
                    </span>
                  </div>
                </div>
              </div>

              {/* SVG Bankroll Curve */}
              <BankrollCurveChart coupons={filteredCoupons} />

              {/* Friend Group Leaderboard + Cloud Sync Status */}
              <div className="rounded-lg border border-[#1F2430] bg-[#101217] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2430] bg-[#161922] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span className="text-xs font-bold text-[#F4F6FA]">
                      Arkadaş Grubu Liderlik Tablosu
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                        cloudEnabled
                          ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]'
                          : 'border-[#2E3647] bg-[#08090C] text-[#8E97A8]'
                      }`}
                    >
                      {cloudEnabled ? 'BULUT SENKRON (SUPABASE)' : 'YEREL MOD'}
                    </span>
                    {!cloudEnabled && (
                      <button
                        type="button"
                        onClick={() => setSupabaseHelpOpen((v) => !v)}
                        className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#38BDF8] hover:bg-[#38BDF8]/20 cursor-pointer"
                      >
                        {supabaseHelpOpen ? 'Kapat' : 'Ortak Bulut Kur (0 TL)'}
                      </button>
                    )}
                  </div>
                </div>

                {supabaseHelpOpen && !cloudEnabled && (
                  <div className="border-b border-[#1F2430] bg-[#08090C] p-3.5 text-[11px] text-[#8E97A8] space-y-2">
                    <p>
                      Tüm arkadaşlarının kuponları tek ortak tabloda birleşsin diye{' '}
                      <strong className="text-[#F4F6FA]">supabase.com</strong>&apos;dan ücretsiz proje açıp SQL Editor&apos;da şu tabloyu oluştur ve Vercel&apos;e{' '}
                      <code className="text-[#22C55E]">SUPABASE_URL</code> +{' '}
                      <code className="text-[#22C55E]">SUPABASE_ANON_KEY</code> ekle:
                    </p>
                    <pre className="overflow-x-auto rounded border border-[#1F2430] bg-[#101217] p-2.5 font-mono text-[10px] text-[#F4F6FA]">
{`create table group_coupons (
  id text primary key,
  name text not null,
  author text not null,
  created_at timestamptz default now(),
  stake numeric not null,
  total_odds numeric not null,
  selections jsonb not null,
  status text default 'bekliyor'
);
alter table group_coupons disable row level security;`}
                    </pre>
                  </div>
                )}

                {groupLeaderboard.length === 0 ? (
                  <div className="px-4 py-5 text-center text-xs text-[#5A6376]">
                    Liderlik tablosu için en az 1 kupon kaydet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#1F2430] bg-[#08090C] font-mono text-[10px] uppercase text-[#5A6376]">
                          <th className="px-4 py-2">Sıra</th>
                          <th className="px-3 py-2">Oyuncu</th>
                          <th className="px-3 py-2 text-center">Kupon</th>
                          <th className="px-3 py-2 text-center">Tutan / Yatan</th>
                          <th className="px-3 py-2 text-center">Başarı</th>
                          <th className="px-4 py-2 text-right">Net Kasa</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1F2430]/70 font-mono tabular-nums">
                        {groupLeaderboard.map((row, idx) => (
                          <tr
                            key={row.author}
                            onClick={() =>
                              setLedgerAuthorFilter(
                                ledgerAuthorFilter === row.author ? 'all' : row.author
                              )
                            }
                            className="hover:bg-[#161922]/60 cursor-pointer transition-colors"
                          >
                            <td className="px-4 py-2 font-bold text-[#8E97A8]">
                              #{idx + 1}
                            </td>
                            <td className="px-3 py-2 font-sans font-semibold text-[#F4F6FA]">
                              <span>{row.author}</span>
                              {idx === 0 && row.net > 0 && (
                                <span className="ml-2 rounded border border-[#22C55E]/40 bg-[#22C55E]/10 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#22C55E]">
                                  KRAL
                                </span>
                              )}
                              {idx === groupLeaderboard.length - 1 &&
                                groupLeaderboard.length > 1 &&
                                row.net < 0 && (
                                  <span className="ml-2 rounded border border-[#EF4444]/40 bg-[#EF4444]/10 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#EF4444]">
                                    YATIRAN
                                  </span>
                                )}
                            </td>
                            <td className="px-3 py-2 text-center text-[#8E97A8]">
                              {row.total}
                            </td>
                            <td className="px-3 py-2 text-center">
                              <span className="text-[#22C55E]">{row.won}</span>
                              <span className="text-[#5A6376]"> / </span>
                              <span className="text-[#EF4444]">{row.lost}</span>
                            </td>
                            <td className="px-3 py-2 text-center text-[#F4F6FA]">
                              %{row.winRate}
                            </td>
                            <td
                              className={`px-4 py-2 text-right font-bold ${
                                row.net > 0
                                  ? 'text-[#22C55E]'
                                  : row.net < 0
                                  ? 'text-[#EF4444]'
                                  : 'text-[#8E97A8]'
                              }`}
                            >
                              {row.net > 0 ? '+' : ''}
                              {row.net.toLocaleString('tr-TR')} TL
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Ledger Filters */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#1F2430] bg-[#101217] p-3">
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
                      className={`rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        ledgerStatusFilter === st.id
                          ? 'border-[#22C55E] bg-[#22C55E] text-[#08090C]'
                          : 'border-[#1F2430] bg-[#08090C] text-[#8E97A8] hover:border-[#2E3647] hover:text-[#F4F6FA]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {ledgerAuthors.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10.5px] font-bold uppercase text-[#5A6376]">
                      Hazırlayan:
                    </span>
                    <select
                      value={ledgerAuthorFilter}
                      onChange={(e) => setLedgerAuthorFilter(e.target.value)}
                      className="h-8 rounded border border-[#1F2430] bg-[#08090C] px-2.5 text-xs font-semibold text-[#F4F6FA] outline-none focus:border-[#22C55E]"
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
                <div className="rounded-lg border border-[#1F2430] bg-[#101217] px-6 py-10 text-center">
                  <Trophy className="mx-auto h-6 w-6 text-[#5A6376]" />
                  <div className="mt-2 text-sm font-bold text-[#F4F6FA]">
                    Kayıtlı Kupon Bulunamadı
                  </div>
                  <p className="mt-1 text-[11.5px] text-[#8E97A8]">
                    Sağdaki Kupon Stüdyosundan kupon kaydederek arkadaş grubunun kasa takibini başlatabilirsin.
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
                        className="rounded-lg border border-[#1F2430] bg-[#101217] overflow-hidden"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2430] bg-[#161922] px-4 py-2.5">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="text-sm font-bold text-[#F4F6FA]">
                              {coupon.name}
                            </span>
                            <span className="rounded border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#38BDF8]">
                              {coupon.author}
                            </span>
                            <span className="font-mono text-[10px] text-[#5A6376] tabular-nums">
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
                                    ? 'border-[#22C55E] bg-[#22C55E] text-[#08090C]'
                                    : st === 'yattı'
                                    ? 'border-[#EF4444] bg-[#EF4444] text-[#F4F6FA]'
                                    : 'border-[#F59E0B] bg-[#F59E0B] text-[#08090C]';
                                return (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => handleUpdateCouponStatus(coupon.id, st)}
                                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase transition-colors ${
                                      active
                                        ? activeStyle
                                        : 'border-[#1F2430] bg-[#08090C] text-[#8E97A8] hover:border-[#2E3647]'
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
                            {coupon.selections.map((leg, i) => {
                              const liveEval = evaluateLegStatus(leg, liveMatchMap);
                              const liveBadgeCls =
                                liveEval.state === 'won'
                                  ? 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#22C55E]'
                                  : liveEval.state === 'winning'
                                  ? 'border-[#22C55E]/35 bg-[#22C55E]/10 text-[#22C55E]'
                                  : liveEval.state === 'lost'
                                  ? 'border-[#EF4444]/50 bg-[#EF4444]/15 text-[#EF4444]'
                                  : liveEval.state === 'losing'
                                  ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
                                  : 'border-[#1F2430] bg-[#101217] text-[#5A6376]';
                              return (
                                <div
                                  key={`${coupon.id}-${leg.matchId}-${i}`}
                                  className="flex items-center justify-between gap-2 rounded border border-[#1F2430] bg-[#08090C] px-2.5 py-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <span className="truncate block font-semibold text-[#F4F6FA]">
                                      {leg.matchName}
                                    </span>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                      <span className="text-[10.5px] font-bold text-[#22C55E]">
                                        {leg.market}
                                      </span>
                                      {liveEval.scoreText && (
                                        <span className="font-mono text-[10px] font-bold text-[#F4F6FA] tabular-nums">
                                          {liveEval.scoreText} ({liveEval.minuteText})
                                        </span>
                                      )}
                                      {liveEval.state !== 'pending' && (
                                        <span
                                          className={`rounded border px-1.5 py-[1px] font-mono text-[9.5px] font-bold uppercase ${liveBadgeCls}`}
                                        >
                                          {liveEval.badgeText}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <span className="shrink-0 font-mono text-xs font-bold text-[#F4F6FA] tabular-nums">
                                    {leg.odds.toFixed(2)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1F2430] pt-2.5">
                            <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                              <span className="text-[#8E97A8]">
                                Oran:{' '}
                                <strong className="text-[#F4F6FA]">
                                  {coupon.totalOdds.toFixed(2)}
                                </strong>
                              </span>
                              <span className="text-[#8E97A8]">
                                Misli:{' '}
                                <strong className="text-[#F4F6FA]">
                                  {coupon.stake} TL
                                </strong>
                              </span>
                              <span className="text-[#8E97A8]">
                                Dönüş:{' '}
                                <strong className="text-[#F4F6FA]">
                                  {payout.toLocaleString('tr-TR', {
                                    maximumFractionDigits: 0,
                                  })}{' '}
                                  TL
                                </strong>
                              </span>
                              {realized !== null && (
                                <span
                                  className={`font-bold ${
                                    realized >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'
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
                                className="inline-flex h-7 items-center gap-1 rounded border border-[#1F2430] bg-[#08090C] px-2 text-[11px] font-semibold text-[#8E97A8] hover:border-[#2E3647] hover:text-[#F4F6FA]"
                              >
                                {copiedCouponId === coupon.id ? (
                                  <Check className="h-3 w-3 text-[#22C55E]" />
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
                                className="h-7 rounded border border-[#1F2430] bg-[#08090C] px-2 text-[11px] font-semibold text-[#8E97A8] hover:border-[#2E3647] hover:text-[#F4F6FA]"
                              >
                                Yükle
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCoupon(coupon.id)}
                                aria-label="Kuponu sil"
                                className="flex h-7 w-7 items-center justify-center rounded border border-[#1F2430] bg-[#08090C] text-[#5A6376] hover:border-[#EF4444]/50 hover:text-[#EF4444]"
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

        {/* Sticky Right Coupon Studio + Mobile Bottom Sheet */}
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

      {/* Terminal Footer */}
      <footer className="border-t border-[#1F2430] bg-[#101217] py-3.5">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-2 px-3 sm:px-5 text-[11px] text-[#5A6376]">
          <span>
            18+ Sorumlu Oyun • İstatistiksel modeller kesin sonuç garanti etmez; bütçenizi aşmadan oynayın.
          </span>
          <span className="font-mono font-bold tracking-wider text-[#8E97A8] tabular-nums">
            KUPON PRO — İSTATİSTİKSEL İDDAA TERMİNALİ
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setApiKeyModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-lg border border-[#2E3647] bg-[#101217] p-4 shadow-2xl shadow-black/70">
            <div className="flex items-center justify-between border-b border-[#1F2430] pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#22C55E]" />
                <h2 className="text-sm font-bold text-[#F4F6FA]">
                  AI API Anahtarı Ayarları
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setApiKeyModalOpen(false)}
                className="rounded border border-[#1F2430] bg-[#08090C] p-1 text-[#8E97A8] hover:border-[#2E3647] hover:text-[#F4F6FA]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 space-y-3">
              <p className="text-xs leading-relaxed text-[#8E97A8]">
                İsteğe bağlı Gemini API anahtarı girersen AI Taktik Raporu ve Kupon Denetimi canlı model üzerinden çalışır. Boş bırakıldığında dahili istatistik motoru otomatik devrededir. Anahtar yalnızca tarayıcında saklanır.
              </p>
              <input
                type="password"
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="AIzaSy..."
                className="h-9 w-full rounded border border-[#1F2430] bg-[#08090C] px-3 font-mono text-xs text-[#F4F6FA] placeholder-[#5A6376] outline-none focus:border-[#22C55E]"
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
                    className="h-8 rounded border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 text-xs font-semibold text-[#EF4444] hover:bg-[#EF4444]/20"
                  >
                    Temizle
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveApiKey}
                  className="h-8 rounded bg-[#22C55E] px-3.5 text-xs font-bold text-[#08090C] hover:bg-[#22C55E]/90"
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
