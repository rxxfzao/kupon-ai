'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Calculator,
  Check,
  Cpu,
  ExternalLink,
  History,
  Layers,
  Loader2,
  MapPin,
  Newspaper,
  Plus,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { calculateCustomValue } from '@/lib/analysis';
import {
  AIPick,
  CouponSelection,
  DeepMatchReport,
  MarketRow,
  Match,
  StructuredAIComment,
  TeamRecentProfile,
} from '@/lib/types';

export interface MatchCenterModalProps {
  match: Match;
  apiKey: string;
  selectedSelection?: CouponSelection;
  onClose: () => void;
  onTogglePick: (
    match: Match,
    market: string,
    odds: number,
    probability: number,
    confidence: AIPick['confidence'],
    isCustomOdd?: boolean
  ) => void;
}

type ModalTab = 'model' | 'value' | 'form' | 'ai';
type MarketFilter = 'all' | 'taraf' | 'gol' | 'ozel';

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

function formatExplicitMatchSchedule(match: Match): string {
  if (match.status === 'live') {
    const clean = match.statusDetail
      .replace(/canlı/i, '')
      .replace(/live/i, '')
      .trim();
    return `CANLI • ${clean || "45'"}`;
  }
  const d = new Date(match.date);
  if (Number.isNaN(d.getTime())) return match.statusDetail || '--:--';

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startTarget - startToday) / 86_400_000);

  const time = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  let dayStr: string;
  if (diffDays === 0) dayStr = 'Bugün';
  else if (diffDays === 1) dayStr = 'Yarın';
  else if (diffDays === -1) dayStr = 'Dün';
  else dayStr = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

  return match.status === 'finished' ? `MS • ${dayStr} ${time}` : `${dayStr} • ${time}`;
}

function TeamLogoLg({ logo, name }: { logo?: string; name: string }) {
  if (logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logo}
        alt={name}
        width={38}
        height={38}
        className="h-9 w-9 shrink-0 object-contain"
      />
    );
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#1F2430] bg-[#161922] font-mono text-xs font-bold text-[#8E97A8]">
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function IndexComparisonBar({
  label,
  homeName,
  awayName,
  homeVal,
  awayVal,
  baseline = 100,
  minVal = 60,
  maxVal = 145,
  suffix = '',
}: {
  label: string;
  homeName: string;
  awayName: string;
  homeVal: number;
  awayVal: number;
  baseline?: number;
  minVal?: number;
  maxVal?: number;
  suffix?: string;
}) {
  const toPct = (v: number) =>
    Math.max(4, Math.min(100, ((v - minVal) / (maxVal - minVal)) * 100));
  const baselinePct = toPct(baseline);

  return (
    <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#8E97A8]">
          {label}
        </span>
        <span className="font-mono text-[10px] text-[#5A6376] tabular-nums">
          Lig Ort. {baseline}
          {suffix}
        </span>
      </div>

      <div className="space-y-2.5">
        {/* Home */}
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="truncate font-semibold text-[#F4F6FA]">{homeName}</span>
            <span className="font-mono font-bold text-[#22C55E] tabular-nums">
              {homeVal.toFixed(0)}
              {suffix}
            </span>
          </div>
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#1F2430]">
            <div
              className="h-full bg-[#22C55E]"
              style={{ width: `${toPct(homeVal)}%` }}
            />
            <div
              className="absolute bottom-0 top-0 w-[1.5px] bg-[#F4F6FA]/40"
              style={{ left: `${baselinePct}%` }}
              title={`Lig Ortalaması: ${baseline}`}
            />
          </div>
        </div>

        {/* Away */}
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="truncate font-medium text-[#8E97A8]">{awayName}</span>
            <span className="font-mono font-bold text-[#38BDF8] tabular-nums">
              {awayVal.toFixed(0)}
              {suffix}
            </span>
          </div>
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#1F2430]">
            <div
              className="h-full bg-[#38BDF8]"
              style={{ width: `${toPct(awayVal)}%` }}
            />
            <div
              className="absolute bottom-0 top-0 w-[1.5px] bg-[#F4F6FA]/40"
              style={{ left: `${baselinePct}%` }}
              title={`Lig Ortalaması: ${baseline}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function formatShortGameDate(iso: string, withYear = false): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    ...(withYear ? { year: '2-digit' } : {}),
  });
}

function RecentFormTable({
  teamName,
  profile,
  accent,
}: {
  teamName: string;
  profile: TeamRecentProfile;
  accent: 'home' | 'away';
}) {
  const trendStyle =
    profile.trend === 'Yükselişte'
      ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]'
      : profile.trend === 'Düşüşte'
      ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
      : 'border-[#2E3647] bg-[#161922] text-[#8E97A8]';

  return (
    <div className="flex flex-col rounded-md border border-[#1F2430] bg-[#08090C] overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-[#1F2430] bg-[#161922]/70 px-3 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              accent === 'home' ? 'bg-[#22C55E]' : 'bg-[#38BDF8]'
            }`}
          />
          <span className="truncate text-xs font-bold text-[#F4F6FA]">
            {teamName}
          </span>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${trendStyle}`}
        >
          {profile.trend === 'Yükselişte' && <TrendingUp className="h-3 w-3" />}
          {profile.trend === 'Düşüşte' && <TrendingDown className="h-3 w-3" />}
          {profile.trend}
        </span>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-4 divide-x divide-[#1F2430] border-b border-[#1F2430] bg-[#101217]">
        <div className="px-2 py-2 text-center">
          <div className="font-mono text-[9px] uppercase text-[#5A6376]">Gol Ort.</div>
          <div className="mt-0.5 font-mono text-[11px] font-bold text-[#F4F6FA] tabular-nums">
            {profile.avgGoalsFor.toFixed(1)}/{profile.avgGoalsAgainst.toFixed(1)}
          </div>
        </div>
        <div className="px-2 py-2 text-center">
          <div className="font-mono text-[9px] uppercase text-[#5A6376]">2.5 Üst</div>
          <div className="mt-0.5 font-mono text-[11px] font-bold text-[#F4F6FA] tabular-nums">
            %{profile.over25Rate}
          </div>
        </div>
        <div className="px-2 py-2 text-center">
          <div className="font-mono text-[9px] uppercase text-[#5A6376]">KG Var</div>
          <div className="mt-0.5 font-mono text-[11px] font-bold text-[#F4F6FA] tabular-nums">
            %{profile.bttsRate}
          </div>
        </div>
        <div className="px-2 py-2 text-center">
          <div className="font-mono text-[9px] uppercase text-[#5A6376]">Clean S.</div>
          <div className="mt-0.5 font-mono text-[11px] font-bold text-[#F4F6FA] tabular-nums">
            %{profile.cleanSheetRate}
          </div>
        </div>
      </div>

      {/* Games Table */}
      {profile.games.length === 0 ? (
        <div className="p-4 text-center text-xs text-[#5A6376]">
          Son maç geçmişi bulunamadı.
        </div>
      ) : (
        <div className="divide-y divide-[#1F2430]">
          {profile.games.slice(0, 5).map((g, idx) => (
            <div
              key={`${g.date}-${g.opponent}-${idx}`}
              className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-[#161922]/60"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-12 shrink-0 font-mono text-[10px] font-medium text-[#5A6376] tabular-nums whitespace-nowrap">
                  {formatShortGameDate(g.date)}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-[#5A6376]">
                  {g.atVs}
                </span>
                <span className="truncate font-medium text-[#F4F6FA]">
                  {g.opponent}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-xs font-bold text-[#F4F6FA] tabular-nums">
                  {g.score}
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded font-mono text-[10px] font-bold ${
                    g.result === 'G'
                      ? 'bg-[#22C55E]/20 text-[#22C55E]'
                      : g.result === 'B'
                      ? 'bg-[#F59E0B]/20 text-[#F59E0B]'
                      : 'bg-[#EF4444]/20 text-[#EF4444]'
                  }`}
                >
                  {g.result}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MatchCenterModal({
  match,
  apiKey,
  selectedSelection,
  onClose,
  onTogglePick,
}: MatchCenterModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('model');
  const [hoveredCell, setHoveredCell] = useState<{ h: number; a: number } | null>(
    null
  );

  // Tab 2: EV Calculator & Market filter
  const [selectedMarketIdx, setSelectedMarketIdx] = useState<number>(0);
  const [customOddInput, setCustomOddInput] = useState<string>(
    match.analysis.marketTable[0]?.odds.toFixed(2) ?? match.odds.home.toFixed(2)
  );
  const [marketFilter, setMarketFilter] = useState<MarketFilter>('all');

  // Tab 3: Deep Match Report
  const [deepReport, setDeepReport] = useState<DeepMatchReport | null>(null);
  const [deepLoading, setDeepLoading] = useState<boolean>(false);
  const [deepError, setDeepError] = useState<string | null>(null);

  // Tab 4: Structured AI Comment
  const [aiComment, setAiComment] = useState<StructuredAIComment | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Lock scroll + Escape key
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // Auto-load deep report when modal opens
  useEffect(() => {
    let cancelled = false;
    async function loadDeepReport() {
      if (!match.espnSport || !match.espnSlug || !match.espnEventId) {
        setDeepError('Bu karşılaşma için canlı derin maç raporu (ESPN) bulunmuyor.');
        return;
      }
      setDeepLoading(true);
      setDeepError(null);
      try {
        const res = await fetch('/api/match-detail', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            espnSport: match.espnSport,
            espnSlug: match.espnSlug,
            espnEventId: match.espnEventId,
            homeTeamId: match.homeTeam.id,
            awayTeamId: match.awayTeam.id,
            homeName: match.homeTeam.name,
            awayName: match.awayTeam.name,
            homeSeasonPpg: match.homeTeam.standing?.ppg,
            awaySeasonPpg: match.awayTeam.standing?.ppg,
            matchDate: match.date,
            baseHomeXg: match.analysis.expectedHomeGoals,
            baseAwayXg: match.analysis.expectedAwayGoals,
            baseHomeWinProb: match.analysis.homeWinProb,
            baseDrawProb: match.analysis.drawProb,
            baseAwayWinProb: match.analysis.awayWinProb,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (!cancelled) setDeepError(data?.error ?? 'Derin rapor yüklenemedi.');
          return;
        }
        if (!cancelled) setDeepReport(data as DeepMatchReport);
      } catch {
        if (!cancelled) setDeepError('Bağlantı hatası nedeniyle derin rapor alınamadı.');
      } finally {
        if (!cancelled) setDeepLoading(false);
      }
    }
    loadDeepReport();
    return () => {
      cancelled = true;
    };
  }, [match]);

  // Sync custom odd input when switching selected market
  const selectedMarketRow: MarketRow | undefined =
    match.analysis.marketTable[selectedMarketIdx] ?? match.analysis.marketTable[0];

  const handleSelectCalcMarket = (idx: number) => {
    setSelectedMarketIdx(idx);
    const row = match.analysis.marketTable[idx];
    if (row) {
      setCustomOddInput(row.odds.toFixed(2));
    }
  };

  const parsedCustomOdd = parseFloat(customOddInput.replace(',', '.'));
  const customValueResult = useMemo(() => {
    if (!selectedMarketRow || !Number.isFinite(parsedCustomOdd) || parsedCustomOdd <= 1.01) {
      return null;
    }
    return calculateCustomValue(selectedMarketRow.probability, parsedCustomOdd);
  }, [selectedMarketRow, parsedCustomOdd]);

  const filteredMarkets = useMemo(() => {
    if (marketFilter === 'all') return match.analysis.marketTable;
    return match.analysis.marketTable.filter((r) => r.category === marketFilter);
  }, [match.analysis.marketTable, marketFilter]);

  const hasOzelMarkets = useMemo(
    () => match.analysis.marketTable.some((r) => r.category === 'ozel'),
    [match.analysis.marketTable]
  );

  // Score Matrix stats
  const scoreMatrix = match.analysis.scoreMatrix;
  const hasMatrix =
    match.sport === 'football' &&
    Array.isArray(scoreMatrix) &&
    scoreMatrix.length > 0 &&
    Array.isArray(scoreMatrix[0]);

  const maxMatrixProb = useMemo(() => {
    if (!hasMatrix) return 15;
    let m = 1;
    for (const row of scoreMatrix) {
      for (const val of row) {
        if (val > m) m = val;
      }
    }
    return m;
  }, [hasMatrix, scoreMatrix]);

  const activeMatrixInfo = useMemo(() => {
    if (!hasMatrix) return null;
    const h = hoveredCell?.h ?? match.analysis.topScores[0]?.home ?? 1;
    const a = hoveredCell?.a ?? match.analysis.topScores[0]?.away ?? 1;
    const prob = scoreMatrix[h]?.[a] ?? 0;
    const fair = prob > 0 ? 100 / prob : 0;
    const outcome = h > a ? 'MS 1' : h < a ? 'MS 2' : 'MS X';
    const goals = h + a >= 3 ? '2.5 Üst' : '2.5 Alt';
    const btts = h > 0 && a > 0 ? 'KG Var' : 'KG Yok';
    return { h, a, prob, fair, outcome, goals, btts };
  }, [hasMatrix, hoveredCell, match.analysis.topScores, scoreMatrix]);

  const handleGenerateAIComment = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai-comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'match',
          match,
          deepReport,
          apiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data?.error ?? 'AI taktik raporu üretilemedi.');
        return;
      }
      setAiComment(data as StructuredAIComment);
    } catch {
      setAiError('Sunucuya bağlanılamadı.');
    } finally {
      setAiLoading(false);
    }
  };

  const formattedSchedule = useMemo(
    () => formatExplicitMatchSchedule(match),
    [match]
  );

  const tabs: Array<{ id: ModalTab; label: string; icon: React.ReactNode }> = [
    {
      id: 'model',
      label: 'Model & Skor Matrisi',
      icon: <BarChart3 className="h-3.5 w-3.5" />,
    },
    {
      id: 'value',
      label: 'Oran & Value (EV)',
      icon: <Calculator className="h-3.5 w-3.5" />,
    },
    {
      id: 'form',
      label: 'Form, H2H & Haber',
      icon: <History className="h-3.5 w-3.5" />,
    },
    {
      id: 'ai',
      label: 'AI Taktik Raporu',
      icon: <Cpu className="h-3.5 w-3.5" />,
    },
  ];

  const homeDots = parseFormDots(match.homeTeam.form);
  const awayDots = parseFormDots(match.awayTeam.form);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#2E3647] bg-[#101217] text-[#F4F6FA] shadow-2xl shadow-black/70">
        {/* Top Meta Bar */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-[#1F2430] bg-[#161922] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="rounded border border-[#2E3647] bg-[#08090C] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#8E97A8]">
              {match.countryCode}
            </span>
            <span className="truncate text-xs font-bold text-[#F4F6FA]">
              {match.leagueName}
            </span>
            <span className="text-[#5A6376]">•</span>
            <span
              className={`shrink-0 inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                match.status === 'live'
                  ? 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]'
                  : 'border-[#1F2430] bg-[#08090C] text-[#F4F6FA]'
              }`}
            >
              {match.status === 'live' && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444] animate-live-dot" />
              )}
              {formattedSchedule}
            </span>
            <span
              className={`hidden sm:inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                match.analysis.dataQuality === 'Pro'
                  ? 'border-[#22C55E]/40 bg-[#22C55E]/15 text-[#22C55E]'
                  : 'border-[#1F2430] bg-[#08090C] text-[#8E97A8]'
              }`}
            >
              {match.analysis.dataQuality === 'Pro' ? 'PRO VERİ' : 'STANDART'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#1F2430] bg-[#08090C] text-[#8E97A8] transition-colors hover:border-[#2E3647] hover:text-[#F4F6FA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Matchup Headline */}
        <div className="shrink-0 border-b border-[#1F2430] bg-[#101217] px-4 py-3.5 sm:py-4">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
            {/* Home */}
            <div className="flex items-center justify-end gap-3 text-right min-w-0">
              <div className="min-w-0">
                <div className="flex items-center justify-end gap-1.5">
                  {match.homeTeam.standing && (
                    <span className="rounded border border-[#1F2430] bg-[#08090C] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#8E97A8] tabular-nums">
                      #{match.homeTeam.standing.rank}
                    </span>
                  )}
                  <h2 className="truncate text-base sm:text-xl font-bold tracking-tight text-[#F4F6FA]">
                    {match.homeTeam.name}
                  </h2>
                </div>
                <div className="mt-1 flex items-center justify-end gap-2">
                  {match.homeTeam.record && (
                    <span className="font-mono text-[11px] text-[#5A6376] tabular-nums">
                      {match.homeTeam.record}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    {homeDots.map((r, i) => (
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
              <TeamLogoLg logo={match.homeTeam.logo} name={match.homeTeam.name} />
            </div>

            {/* Center Score / Projection Box */}
            <div className="flex flex-col items-center justify-center rounded-md border border-[#1F2430] bg-[#08090C] px-4 py-2 text-center min-w-[104px]">
              {match.status === 'live' || match.status === 'finished' ? (
                <>
                  <div
                    className={`font-mono text-xl font-bold tabular-nums ${
                      match.status === 'live' ? 'text-[#EF4444]' : 'text-[#F4F6FA]'
                    }`}
                  >
                    {match.homeScore ?? 0} - {match.awayScore ?? 0}
                  </div>
                  <div className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#8E97A8]">
                    {match.status === 'live' ? `CANLI • ${match.statusDetail}` : 'MAÇ SONU'}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#5A6376]">
                    MODEL TAHMİN
                  </div>
                  <div className="font-mono text-xl font-bold text-[#F4F6FA] tabular-nums">
                    {match.analysis.predictedScore}
                  </div>
                  {typeof match.analysis.expectedHomeGoals === 'number' &&
                    typeof match.analysis.expectedAwayGoals === 'number' && (
                      <div className="font-mono text-[10px] font-semibold text-[#22C55E] tabular-nums">
                        {match.analysis.expectedHomeGoals.toFixed(2)} -{' '}
                        {match.analysis.expectedAwayGoals.toFixed(2)} xG
                      </div>
                    )}
                </>
              )}
            </div>

            {/* Away */}
            <div className="flex items-center justify-start gap-3 text-left min-w-0">
              <TeamLogoLg logo={match.awayTeam.logo} name={match.awayTeam.name} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="truncate text-base sm:text-xl font-bold tracking-tight text-[#F4F6FA]">
                    {match.awayTeam.name}
                  </h2>
                  {match.awayTeam.standing && (
                    <span className="rounded border border-[#1F2430] bg-[#08090C] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#8E97A8] tabular-nums">
                      #{match.awayTeam.standing.rank}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    {awayDots.map((r, i) => (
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
                  {match.awayTeam.record && (
                    <span className="font-mono text-[11px] text-[#5A6376] tabular-nums">
                      {match.awayTeam.record}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Venue / Attendance bar when available */}
          {(deepReport?.venue || deepReport?.attendance) && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-4 border-t border-[#1F2430] pt-2.5 text-[11px] text-[#8E97A8]">
              {deepReport.venue && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-[#5A6376]" />
                  {deepReport.venue}
                  {deepReport.city ? `, ${deepReport.city}` : ''}
                </span>
              )}
              {typeof deepReport.attendance === 'number' && deepReport.attendance > 0 && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Users className="h-3 w-3 text-[#5A6376]" />
                  {deepReport.attendance.toLocaleString('tr-TR')} Seyirci
                </span>
              )}
            </div>
          )}
        </div>

        {/* 4 Terminal Tabs */}
        <div className="shrink-0 flex items-center overflow-x-auto border-b border-[#1F2430] bg-[#08090C] px-4 no-scrollbar">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex shrink-0 items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'text-[#22C55E]'
                    : 'text-[#8E97A8] hover:text-[#F4F6FA]'
                }`}
              >
                <span className={isActive ? 'text-[#22C55E]' : 'text-[#5A6376]'}>
                  {tab.icon}
                </span>
                {tab.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#22C55E]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#101217]">
          {/* TAB 1: MODEL & SKOR MATRİSİ */}
          {activeTab === 'model' && (
            <>
              {/* Win Probability Horizontal Bar */}
              <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3.5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-sm font-bold text-[#F4F6FA]">
                    Kazanma Olasılık Dağılımı
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#8E97A8] tabular-nums">
                    Spotlight {match.analysis.spotlightScore}/100 • Risk: {match.analysis.riskLevel}
                  </span>
                </div>

                <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#1F2430]">
                  <div
                    className="h-full bg-[#22C55E] transition-all"
                    style={{ width: `${match.analysis.homeWinProb}%` }}
                  />
                  {match.sport === 'football' && match.analysis.drawProb > 0 && (
                    <div
                      className="h-full bg-[#5A6376] transition-all"
                      style={{ width: `${match.analysis.drawProb}%` }}
                    />
                  )}
                  <div
                    className="h-full bg-[#38BDF8] transition-all"
                    style={{ width: `${match.analysis.awayWinProb}%` }}
                  />
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-xs tabular-nums">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#22C55E]" />
                    <span className="text-[#8E97A8]">MS 1</span>
                    <span className="font-bold text-[#F4F6FA]">
                      %{match.analysis.homeWinProb}
                    </span>
                  </div>
                  {match.sport === 'football' && (
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#5A6376]" />
                      <span className="text-[#8E97A8]">X</span>
                      <span className="font-bold text-[#F4F6FA]">
                        %{match.analysis.drawProb}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#38BDF8]" />
                    <span className="text-[#8E97A8]">MS 2</span>
                    <span className="font-bold text-[#F4F6FA]">
                      %{match.analysis.awayWinProb}
                    </span>
                  </div>
                </div>
              </div>

              {/* Football Goal Metrics Strip */}
              {match.sport === 'football' && (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {[
                    {
                      label: 'Toplam xG',
                      value:
                        typeof match.analysis.expectedHomeGoals === 'number' &&
                        typeof match.analysis.expectedAwayGoals === 'number'
                          ? (
                              match.analysis.expectedHomeGoals +
                              match.analysis.expectedAwayGoals
                            ).toFixed(2)
                          : '—',
                    },
                    {
                      label: '1.5 Üst',
                      value:
                        typeof match.analysis.over15Prob === 'number'
                          ? `%${match.analysis.over15Prob}`
                          : '—',
                    },
                    {
                      label: '2.5 Üst',
                      value:
                        typeof match.analysis.over25Prob === 'number'
                          ? `%${match.analysis.over25Prob}`
                          : '—',
                    },
                    {
                      label: '3.5 Üst',
                      value:
                        typeof match.analysis.over35Prob === 'number'
                          ? `%${match.analysis.over35Prob}`
                          : '—',
                    },
                    {
                      label: 'KG Var',
                      value:
                        typeof match.analysis.bttsProb === 'number'
                          ? `%${match.analysis.bttsProb}`
                          : '—',
                    },
                    {
                      label: 'İY 0.5 Üst',
                      value:
                        typeof match.analysis.firstHalfOver05Prob === 'number'
                          ? `%${match.analysis.firstHalfOver05Prob}`
                          : '—',
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-md border border-[#1F2430] bg-[#08090C] px-2.5 py-2 text-center"
                    >
                      <div className="font-mono text-[9.5px] uppercase text-[#5A6376]">
                        {item.label}
                      </div>
                      <div className="mt-0.5 font-mono text-xs font-bold text-[#F4F6FA] tabular-nums">
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Matrix + Attack/Defense Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 5x5 Dixon-Coles Scoreline Heatmap (Dark Obsidian to Green #22C55E) */}
                {hasMatrix ? (
                  <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3.5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#F4F6FA]">
                          Dixon-Coles 5×5 Skor Matrisi
                        </h3>
                        <p className="text-[11px] text-[#5A6376]">
                          Satır: {match.homeTeam.shortName} • Sütun: {match.awayTeam.shortName}
                        </p>
                      </div>
                      {activeMatrixInfo && (
                        <div className="rounded border border-[#2E3647] bg-[#101217] px-2 py-1 text-right font-mono text-[11px] tabular-nums">
                          <span className="font-bold text-[#22C55E]">
                            {activeMatrixInfo.h}-{activeMatrixInfo.a}
                          </span>
                          <span className="ml-1.5 font-bold text-[#F4F6FA]">
                            %{activeMatrixInfo.prob.toFixed(1)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-[24px_repeat(5,minmax(0,1fr))] gap-1">
                      {/* Header Row */}
                      <div />
                      {[0, 1, 2, 3, 4].map((a) => (
                        <div
                          key={`col-${a}`}
                          className="pb-1 text-center font-mono text-[10px] font-bold text-[#38BDF8] tabular-nums"
                        >
                          {a}
                        </div>
                      ))}

                      {/* Matrix Rows */}
                      {[0, 1, 2, 3, 4].map((h) => (
                        <React.Fragment key={`row-${h}`}>
                          <div className="flex items-center justify-center font-mono text-[10px] font-bold text-[#22C55E] tabular-nums">
                            {h}
                          </div>
                          {[0, 1, 2, 3, 4].map((a) => {
                            const val = scoreMatrix[h]?.[a] ?? 0;
                            const intensity = Math.min(1, val / Math.max(maxMatrixProb, 1));
                            const alpha = 0.06 + intensity * 0.72;
                            const isTop =
                              match.analysis.topScores[0]?.home === h &&
                              match.analysis.topScores[0]?.away === a;
                            const isHovered =
                              hoveredCell?.h === h && hoveredCell?.a === a;

                            return (
                              <div
                                key={`${h}-${a}`}
                                onMouseEnter={() => setHoveredCell({ h, a })}
                                onMouseLeave={() => setHoveredCell(null)}
                                style={{
                                  backgroundColor: `rgba(34, 197, 94, ${alpha.toFixed(3)})`,
                                }}
                                className={`flex h-10 cursor-crosshair flex-col items-center justify-center rounded border transition-colors ${
                                  isHovered
                                    ? 'border-[#F4F6FA] ring-1 ring-[#F4F6FA]/40'
                                    : isTop
                                    ? 'border-[#22C55E]'
                                    : 'border-[#1F2430]'
                                }`}
                              >
                                <span
                                  className={`font-mono text-[11px] font-bold tabular-nums ${
                                    intensity > 0.62 ? 'text-[#08090C]' : 'text-[#F4F6FA]'
                                  }`}
                                >
                                  {val.toFixed(1)}%
                                </span>
                              </div>
                            );
                          })}
                        </React.Fragment>
                      ))}
                    </div>

                    {activeMatrixInfo && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#1F2430] pt-2.5 font-mono text-[11px] text-[#8E97A8] tabular-nums">
                        <span>
                          Adil Oran:{' '}
                          <strong className="text-[#F4F6FA]">
                            {activeMatrixInfo.fair > 0
                              ? activeMatrixInfo.fair.toFixed(2)
                              : '—'}
                          </strong>
                        </span>
                        <span>
                          {activeMatrixInfo.outcome} • {activeMatrixInfo.goals} •{' '}
                          {activeMatrixInfo.btts}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col justify-between rounded-md border border-[#1F2430] bg-[#08090C] p-3.5">
                    <div>
                      <h3 className="text-sm font-bold text-[#F4F6FA]">
                        Sayı &amp; Tempo Projeksiyonu
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#8E97A8]">
                        {match.analysis.summary}
                      </p>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <div className="rounded border border-[#1F2430] bg-[#101217] p-3">
                        <div className="font-mono text-[10px] uppercase text-[#5A6376]">
                          Tahmini Skor
                        </div>
                        <div className="mt-1 font-mono text-lg font-bold text-[#F4F6FA] tabular-nums">
                          {match.analysis.predictedScore}
                        </div>
                      </div>
                      <div className="rounded border border-[#1F2430] bg-[#101217] p-3">
                        <div className="font-mono text-[10px] uppercase text-[#5A6376]">
                          Toplam Barem
                        </div>
                        <div className="mt-1 font-mono text-lg font-bold text-[#38BDF8] tabular-nums">
                          {match.odds.totalLine ?? '—'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Attack & Defense Index Comparison Bars */}
                <div className="flex flex-col gap-3">
                  {match.homeTeam.standing && match.awayTeam.standing ? (
                    <>
                      <IndexComparisonBar
                        label="Hücum Gücü İndeksi"
                        homeName={match.homeTeam.name}
                        awayName={match.awayTeam.name}
                        homeVal={match.homeTeam.standing.attackIndex}
                        awayVal={match.awayTeam.standing.attackIndex}
                        baseline={100}
                        minVal={55}
                        maxVal={150}
                      />
                      <IndexComparisonBar
                        label="Savunma Direnci İndeksi"
                        homeName={match.homeTeam.name}
                        awayName={match.awayTeam.name}
                        homeVal={match.homeTeam.standing.defenseIndex}
                        awayVal={match.awayTeam.standing.defenseIndex}
                        baseline={100}
                        minVal={55}
                        maxVal={150}
                      />
                    </>
                  ) : (
                    <>
                      <IndexComparisonBar
                        label="Sezon Galibiyet Oranı"
                        homeName={match.homeTeam.name}
                        awayName={match.awayTeam.name}
                        homeVal={Math.round(match.homeTeam.winRate * 100)}
                        awayVal={Math.round(match.awayTeam.winRate * 100)}
                        baseline={50}
                        minVal={0}
                        maxVal={100}
                        suffix="%"
                      />
                      <IndexComparisonBar
                        label="Model Kazanma Olasılığı"
                        homeName={match.homeTeam.name}
                        awayName={match.awayTeam.name}
                        homeVal={match.analysis.homeWinProb}
                        awayVal={match.analysis.awayWinProb}
                        baseline={50}
                        minVal={0}
                        maxVal={100}
                        suffix="%"
                      />
                    </>
                  )}

                  {/* Top 5 Exact Scores — clickable to add Exact Score bet */}
                  <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#8E97A8]">
                        En Olası 5 Skor
                      </span>
                      <span className="text-[10px] text-[#5A6376]">
                        Skor bahsi için tıkla
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {match.analysis.topScores.slice(0, 5).map((s, idx) => {
                        const marketName = `Skor ${s.score}`;
                        const exactOdds = Math.max(
                          4.5,
                          Math.min(
                            18,
                            Math.round((100 / Math.max(4, s.probability)) * 0.86 * 100) / 100
                          )
                        );
                        const isPicked = selectedSelection?.market === marketName;
                        return (
                          <button
                            key={`${s.score}-${idx}`}
                            type="button"
                            onClick={() =>
                              onTogglePick(
                                match,
                                marketName,
                                exactOdds,
                                Math.max(4, Math.round(s.probability)),
                                'Sürpriz'
                              )
                            }
                            title={`Kesin Skor ${s.score} • Tahmini Oran ${exactOdds.toFixed(2)}`}
                            className={`flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                              isPicked
                                ? 'border-[#A855F7] bg-[#A855F7]/20 text-[#E9D5FF]'
                                : idx === 0
                                ? 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#22C55E] hover:border-[#22C55E]'
                                : 'border-[#1F2430] bg-[#101217] text-[#F4F6FA] hover:border-[#2E3647] hover:bg-[#161922]'
                            }`}
                          >
                            <span className="font-bold">{s.score}</span>
                            <span className="text-[10px] opacity-75">
                              %{s.probability.toFixed(1)}
                            </span>
                            <span className="text-[10px] font-semibold text-[#C084FC]">
                              {exactOdds.toFixed(2)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bayesian Live Calibration & Signal Attribution */}
              {deepReport?.calibrated && (
                <div className="rounded-md border border-[#22C55E]/30 bg-[#08090C] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2430] pb-2.5">
                    <div>
                      <div className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#22C55E]">
                        Canlı Kalibre Model (Sezon + Son 5 + H2H + Dinlenme)
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#8E97A8]">
                        Kalibre Öneri:{' '}
                        <span className="font-mono font-bold text-[#F4F6FA]">
                          {deepReport.calibrated.recommendedMarket}
                        </span>
                        {typeof deepReport.homeRestDays === 'number' &&
                          typeof deepReport.awayRestDays === 'number' && (
                            <span className="ml-2 font-mono text-[10.5px] text-[#5A6376]">
                              • Dinlenme: {match.homeTeam.shortName}{' '}
                              <span className="text-[#F4F6FA]">{deepReport.homeRestDays}g</span> /{' '}
                              {match.awayTeam.shortName}{' '}
                              <span className="text-[#F4F6FA]">{deepReport.awayRestDays}g</span>
                            </span>
                          )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] tabular-nums">
                      {typeof deepReport.calibrated.homeXg === 'number' &&
                        typeof deepReport.calibrated.awayXg === 'number' && (
                          <span className="rounded border border-[#1F2430] bg-[#101217] px-2 py-0.5 text-[#F4F6FA]">
                            xG {deepReport.calibrated.homeXg.toFixed(2)} -{' '}
                            {deepReport.calibrated.awayXg.toFixed(2)}
                          </span>
                        )}
                      <span className="rounded border border-[#1F2430] bg-[#101217] px-2 py-0.5 text-[#22C55E]">
                        1:%{deepReport.calibrated.homeWinProb}
                      </span>
                      {match.sport === 'football' && (
                        <span className="rounded border border-[#1F2430] bg-[#101217] px-2 py-0.5 text-[#8E97A8]">
                          X:%{deepReport.calibrated.drawProb}
                        </span>
                      )}
                      <span className="rounded border border-[#1F2430] bg-[#101217] px-2 py-0.5 text-[#38BDF8]">
                        2:%{deepReport.calibrated.awayWinProb}
                      </span>
                      {typeof deepReport.calibrated.over25Prob === 'number' && (
                        <span className="rounded border border-[#1F2430] bg-[#101217] px-2 py-0.5 text-[#F59E0B]">
                          2.5Ü:%{deepReport.calibrated.over25Prob}
                        </span>
                      )}
                    </div>
                  </div>

                  {deepReport.calibrated.signals.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {deepReport.calibrated.signals.map((sig, idx) => {
                        const badgeColor =
                          sig.direction === 'home' || sig.direction === 'over'
                            ? 'text-[#22C55E] border-[#22C55E]/35 bg-[#22C55E]/10'
                            : sig.direction === 'away' || sig.direction === 'under'
                            ? 'text-[#38BDF8] border-[#38BDF8]/35 bg-[#38BDF8]/10'
                            : 'text-[#8E97A8] border-[#2E3647] bg-[#161922]';
                        return (
                          <div
                            key={`${sig.label}-${idx}`}
                            className="rounded border border-[#1F2430] bg-[#101217] p-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[#F4F6FA]">
                                {sig.label}
                              </span>
                              <span
                                className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${badgeColor}`}
                              >
                                {sig.impact}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-snug text-[#8E97A8]">
                              {sig.detail}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Tactical, Motivation & Risk Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-md border border-[#1F2430] border-t-2 border-t-[#22C55E] bg-[#08090C] p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#22C55E]">
                    <Activity className="h-3.5 w-3.5" />
                    Taktik Okuma
                  </div>
                  <p className="text-xs leading-relaxed text-[#8E97A8]">
                    {match.analysis.tacticalNote}
                  </p>
                </div>

                <div className="rounded-md border border-[#1F2430] border-t-2 border-t-[#38BDF8] bg-[#08090C] p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#38BDF8]">
                    <Trophy className="h-3.5 w-3.5" />
                    Motivasyon &amp; Tablo
                  </div>
                  <p className="text-xs leading-relaxed text-[#8E97A8]">
                    {match.analysis.motivationNote}
                  </p>
                </div>

                <div className="rounded-md border border-[#1F2430] border-t-2 border-t-[#F59E0B] bg-[#08090C] p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#F59E0B]">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Risk Uyarısı
                  </div>
                  <p className="text-xs leading-relaxed text-[#8E97A8]">
                    {match.analysis.riskWarning}
                  </p>
                </div>
              </div>

              {match.analysis.keyFactors.length > 0 && (
                <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3">
                  <div className="mb-2 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#8E97A8]">
                    Öne Çıkan Veri Noktaları
                  </div>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-[#8E97A8]">
                    {match.analysis.keyFactors.map((factor, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#22C55E]" />
                        <span>{factor}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {/* TAB 2: ORAN & VALUE (EV) */}
          {activeTab === 'value' && (
            <>
              {/* Interactive Custom İddaa Odds EV Calculator */}
              <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#F4F6FA]">
                      Özel İddaa Oranı EV &amp; Kelly Hesaplayıcı
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#5A6376]">
                      Nesine, Misli veya Bilyoner&apos;deki gerçek oranı girip istatistiksel değeri anında ölç.
                    </p>
                  </div>
                  {customValueResult && (
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wider ${
                        customValueResult.verdict === 'Güçlü Değer'
                          ? 'border-[#22C55E]/40 bg-[#22C55E]/15 text-[#22C55E]'
                          : customValueResult.verdict === 'Pozitif Değer'
                          ? 'border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8]'
                          : customValueResult.verdict === 'Adil Oran'
                          ? 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]'
                          : 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]'
                      }`}
                    >
                      {customValueResult.verdict}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[1fr_160px_auto] gap-3 items-end">
                  <div>
                    <label className="mb-1 block font-mono text-[10.5px] font-semibold uppercase text-[#8E97A8]">
                      Market Seçimi
                    </label>
                    <select
                      value={selectedMarketIdx}
                      onChange={(e) => handleSelectCalcMarket(Number(e.target.value))}
                      className="h-9 w-full rounded border border-[#1F2430] bg-[#101217] px-2.5 text-xs font-medium text-[#F4F6FA] outline-none focus:border-[#22C55E]"
                    >
                      {match.analysis.marketTable.map((row, idx) => (
                        <option key={`${row.market}-${idx}`} value={idx}>
                          {row.market} — Model: %{row.probability} (Adil: {row.fairOdds.toFixed(2)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-mono text-[10.5px] font-semibold uppercase text-[#8E97A8]">
                      Gerçek İddaa Oranı
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1.02"
                      max="100"
                      value={customOddInput}
                      onChange={(e) => setCustomOddInput(e.target.value)}
                      className="h-9 w-full rounded border border-[#1F2430] bg-[#101217] px-3 font-mono text-sm font-bold text-[#F4F6FA] tabular-nums outline-none focus:border-[#22C55E]"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={!selectedMarketRow || !customValueResult}
                    onClick={() => {
                      if (!selectedMarketRow || !customValueResult) return;
                      onTogglePick(
                        match,
                        selectedMarketRow.market,
                        Number(parsedCustomOdd.toFixed(2)),
                        selectedMarketRow.probability,
                        deriveConfidence(selectedMarketRow.probability),
                        true
                      );
                    }}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded bg-[#22C55E] px-3.5 text-xs font-bold text-[#08090C] transition-colors hover:bg-[#22C55E]/90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Özel Oranla Kupona Ekle
                  </button>
                </div>

                {customValueResult && (
                  <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-[#1F2430] pt-3.5">
                    <div className="rounded border border-[#1F2430] bg-[#101217] p-2.5">
                      <div className="font-mono text-[9.5px] uppercase text-[#5A6376]">
                        Gerçek Value (EV)
                      </div>
                      <div
                        className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                          customValueResult.valueEdgePct > 0
                            ? 'text-[#22C55E]'
                            : customValueResult.valueEdgePct < -2
                            ? 'text-[#EF4444]'
                            : 'text-[#F59E0B]'
                        }`}
                      >
                        {customValueResult.valueEdgePct > 0 ? '+' : ''}
                        {customValueResult.valueEdgePct.toFixed(1)}%
                      </div>
                    </div>

                    <div className="rounded border border-[#1F2430] bg-[#101217] p-2.5">
                      <div className="font-mono text-[9.5px] uppercase text-[#5A6376]">
                        Model Adil Oran
                      </div>
                      <div className="mt-0.5 font-mono text-base font-bold text-[#F4F6FA] tabular-nums">
                        {customValueResult.fairOdds.toFixed(2)}
                      </div>
                    </div>

                    <div className="rounded border border-[#1F2430] bg-[#101217] p-2.5">
                      <div className="font-mono text-[9.5px] uppercase text-[#5A6376]">
                        Önerilen Kasa (Kelly)
                      </div>
                      <div className="mt-0.5 font-mono text-base font-bold text-[#F59E0B] tabular-nums">
                        %{customValueResult.kellyPct.toFixed(1)}{' '}
                        <span className="text-xs font-normal text-[#5A6376]">
                          (K{customValueResult.kellyUnit}/10)
                        </span>
                      </div>
                    </div>

                    <div className="rounded border border-[#1F2430] bg-[#101217] p-2.5">
                      <div className="font-mono text-[9.5px] uppercase text-[#5A6376]">
                        Model vs Piyasa %
                      </div>
                      <div className="mt-0.5 font-mono text-base font-bold text-[#F4F6FA] tabular-nums">
                        %{customValueResult.modelProb}{' '}
                        <span className="text-xs font-normal text-[#5A6376]">
                          / %{customValueResult.impliedProb}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Opening -> Current Line Movement ("Oran Hareketi") */}
              {match.odds.movements && match.odds.movements.length > 0 && (
                <div className="rounded-md border border-[#F59E0B]/35 bg-[#08090C] p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#F59E0B]">
                      Piyasa Oran Hareketi (Açılış → Güncel)
                    </span>
                    <span className="text-[10px] text-[#8E97A8]">
                      Düşen oran = para akışı
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {match.odds.movements.map((mv) => {
                      const isDrop = mv.dropPct > 0;
                      return (
                        <div
                          key={mv.market}
                          className={`inline-flex items-center gap-2 rounded border px-2.5 py-1.5 font-mono text-xs tabular-nums ${
                            isDrop
                              ? 'border-[#22C55E]/40 bg-[#22C55E]/10'
                              : 'border-[#1F2430] bg-[#101217]'
                          }`}
                        >
                          <span className="font-sans text-[11px] font-semibold text-[#F4F6FA]">
                            {mv.market}
                          </span>
                          <span className="text-[#5A6376] line-through">
                            {mv.openOdds.toFixed(2)}
                          </span>
                          <span className="text-[#8E97A8]">→</span>
                          <span className="font-bold text-[#F4F6FA]">
                            {mv.currentOdds.toFixed(2)}
                          </span>
                          <span
                            className={`text-[10px] font-bold ${
                              isDrop ? 'text-[#22C55E]' : 'text-[#EF4444]'
                            }`}
                          >
                            {isDrop ? `↓-${mv.dropPct.toFixed(1)}%` : `↑+${Math.abs(mv.dropPct).toFixed(1)}%`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Complete Market Table */}
              <div className="overflow-hidden rounded-md border border-[#1F2430] bg-[#08090C]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2430] bg-[#161922] px-3.5 py-2.5">
                  <span className="text-sm font-bold text-[#F4F6FA]">
                    Tüm Marketler &amp; Value Tablosu
                  </span>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'all', label: 'Tümü' },
                        { id: 'taraf', label: 'Taraf' },
                        { id: 'gol', label: 'Gol' },
                        ...(hasOzelMarkets ? [{ id: 'ozel', label: 'Özel' }] : []),
                      ] as Array<{ id: MarketFilter; label: string }>
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMarketFilter(f.id)}
                        className={`rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          marketFilter === f.id
                            ? 'border-[#22C55E] bg-[#22C55E] text-[#08090C]'
                            : 'border-transparent text-[#8E97A8] hover:border-[#2E3647] hover:bg-[#101217] hover:text-[#F4F6FA]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#1F2430] bg-[#101217] font-mono text-[10px] uppercase tracking-wider text-[#5A6376]">
                        <th className="px-3.5 py-2 font-bold">Market</th>
                        <th className="px-2.5 py-2 text-right font-bold">Model %</th>
                        <th className="px-2.5 py-2 text-right font-bold">Oran</th>
                        <th className="px-2.5 py-2 text-right font-bold">Adil Oran</th>
                        <th className="px-2.5 py-2 text-right font-bold">EV %</th>
                        <th className="px-2.5 py-2 text-right font-bold">Kelly</th>
                        <th className="px-3.5 py-2 text-right font-bold">İşlem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F2430]">
                      {filteredMarkets.map((row) => {
                        const isSelected = selectedSelection?.market === row.market;
                        return (
                          <tr
                            key={row.market}
                            className="hover:bg-[#161922]/60 transition-colors"
                          >
                            <td className="px-3.5 py-2.5 font-semibold text-[#F4F6FA]">
                              {row.market}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono font-bold text-[#F4F6FA] tabular-nums">
                              %{row.probability}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono font-bold text-[#F4F6FA] tabular-nums">
                              {row.odds.toFixed(2)}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono text-[#8E97A8] tabular-nums">
                              {row.fairOdds.toFixed(2)}
                            </td>
                            <td
                              className={`px-2.5 py-2.5 text-right font-mono font-bold tabular-nums ${
                                row.valueEdge > 0
                                  ? 'text-[#22C55E]'
                                  : row.valueEdge < -4
                                  ? 'text-[#EF4444]'
                                  : 'text-[#5A6376]'
                              }`}
                            >
                              {row.valueEdge > 0 ? '+' : ''}
                              {row.valueEdge.toFixed(1)}%
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono font-semibold text-[#F59E0B] tabular-nums">
                              {row.kellyUnit}/10
                            </td>
                            <td className="px-3.5 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  onTogglePick(
                                    match,
                                    row.market,
                                    row.odds,
                                    row.probability,
                                    deriveConfidence(row.probability)
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                  isSelected
                                    ? 'border-[#22C55E] bg-[#22C55E] text-[#08090C]'
                                    : 'border-[#2E3647] bg-[#101217] text-[#F4F6FA] hover:border-[#22C55E] hover:text-[#22C55E]'
                                }`}
                              >
                                {isSelected ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    Eklendi
                                  </>
                                ) : (
                                  <>
                                    <Plus className="h-3 w-3" />
                                    Ekle
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* TAB 3: FORM, H2H & HABER */}
          {activeTab === 'form' && (
            <>
              {deepLoading && (
                <div className="flex items-center justify-center gap-2 rounded-md border border-[#1F2430] bg-[#08090C] py-12 text-xs text-[#8E97A8]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#22C55E]" />
                  Son 5 maç, H2H geçmişi ve takım istatistikleri çekiliyor...
                </div>
              )}

              {!deepLoading && deepError && !deepReport && (
                <div className="flex items-center gap-2.5 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3.5 text-xs font-medium text-[#F59E0B]">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{deepError}</span>
                </div>
              )}

              {!deepLoading && deepReport && (
                <>
                  {/* Sharp Signals */}
                  {deepReport.sharpAlerts.length > 0 && (
                    <div className="rounded-md border border-[#22C55E]/35 bg-[#22C55E]/10 p-3.5">
                      <div className="mb-2 flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#22C55E]">
                        <Layers className="h-3.5 w-3.5" />
                        Keskin Sinyaller
                      </div>
                      <ul className="space-y-1 text-xs text-[#F4F6FA]">
                        {deepReport.sharpAlerts.map((alert, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#22C55E]" />
                            <span>{alert}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Side-by-Side Last 5 Matches */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <RecentFormTable
                      teamName={match.homeTeam.name}
                      profile={deepReport.homeRecent}
                      accent="home"
                    />
                    <RecentFormTable
                      teamName={match.awayTeam.name}
                      profile={deepReport.awayRecent}
                      accent="away"
                    />
                  </div>

                  {/* H2H History */}
                  <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2430] pb-2.5">
                      <div>
                        <h3 className="text-sm font-bold text-[#F4F6FA]">
                          Kafa Kafaya (H2H) Geçmişi
                        </h3>
                        <p className="mt-0.5 text-[11px] text-[#8E97A8]">
                          {deepReport.h2hSummary}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold tabular-nums">
                        {typeof deepReport.h2hAvgGoals === 'number' && (
                          <span className="rounded border border-[#1F2430] bg-[#101217] px-2 py-1 text-[#F4F6FA]">
                            Ort. {deepReport.h2hAvgGoals.toFixed(2)} Gol
                          </span>
                        )}
                        {typeof deepReport.h2hOver25Rate === 'number' && (
                          <span className="rounded border border-[#22C55E]/35 bg-[#22C55E]/10 px-2 py-1 text-[#22C55E]">
                            2.5Ü %{deepReport.h2hOver25Rate}
                          </span>
                        )}
                        {typeof deepReport.h2hBttsRate === 'number' && (
                          <span className="rounded border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-1 text-[#38BDF8]">
                            KGV %{deepReport.h2hBttsRate}
                          </span>
                        )}
                      </div>
                    </div>

                    {deepReport.h2hGames.length === 0 ? (
                      <div className="pt-3 text-xs text-[#5A6376]">
                        Kayıtlı yakın dönem H2H karşılaşması bulunamadı.
                      </div>
                    ) : (
                      <div className="mt-2 divide-y divide-[#1F2430]">
                        {deepReport.h2hGames.map((g, idx) => (
                          <div
                            key={`${g.date}-${idx}`}
                            className="flex items-center justify-between gap-2 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="shrink-0 font-mono text-[10px] text-[#5A6376] tabular-nums whitespace-nowrap">
                                {formatShortGameDate(g.date, true)}
                              </span>
                              <span className="truncate font-medium text-[#F4F6FA]">
                                {g.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                              <span className="font-bold text-[#F4F6FA]">{g.score}</span>
                              {g.btts && (
                                <span className="rounded border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#38BDF8]">
                                  KGV
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Live Injury Report (NBA & Soccer when available) */}
                  {deepReport.injuries && deepReport.injuries.length > 0 && (
                    <div className="rounded-md border border-[#EF4444]/35 bg-[#08090C] p-3.5">
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-[#F4F6FA]">
                          <AlertTriangle className="h-3.5 w-3.5 text-[#EF4444]" />
                          Canlı Sakatlık &amp; Eksik Raporu
                        </div>
                        <span className="font-mono text-[10.5px] font-bold text-[#EF4444] tabular-nums">
                          {deepReport.injuries.length} Oyuncu
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {deepReport.injuries.map((inj, idx) => {
                          const isOut = inj.status.toLowerCase() === 'out';
                          return (
                            <div
                              key={`${inj.playerName}-${idx}`}
                              className="flex items-start justify-between gap-2 rounded border border-[#1F2430] bg-[#101217] px-2.5 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-[#F4F6FA]">
                                  {inj.playerName}
                                  {inj.position ? (
                                    <span className="ml-1 font-mono text-[10px] text-[#5A6376]">
                                      ({inj.position})
                                    </span>
                                  ) : null}
                                </div>
                                <div className="text-[10.5px] text-[#8E97A8] truncate">
                                  {inj.teamName}
                                  {inj.detail ? ` • ${inj.detail}` : ''}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                  isOut
                                    ? 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]'
                                    : 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]'
                                }`}
                              >
                                {isOut ? 'OUT' : inj.status}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Leaders & News */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {deepReport.leaders.length > 0 && (
                      <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3.5">
                        <div className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-[#F4F6FA]">
                          <Trophy className="h-3.5 w-3.5 text-[#F59E0B]" />
                          Takım Liderleri
                        </div>
                        <div className="divide-y divide-[#1F2430]">
                          {deepReport.leaders.map((leader, idx) => (
                            <div
                              key={`${leader.playerName}-${idx}`}
                              className="flex items-center justify-between gap-2 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-[#F4F6FA]">
                                  {leader.playerName}
                                </div>
                                <div className="text-[10px] text-[#5A6376]">
                                  {leader.teamName} • {leader.category}
                                </div>
                              </div>
                              <span className="shrink-0 rounded border border-[#22C55E]/35 bg-[#22C55E]/10 px-2 py-0.5 font-mono text-xs font-bold text-[#22C55E] tabular-nums">
                                {leader.statValue}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {deepReport.news.length > 0 && (
                      <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3.5">
                        <div className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-[#F4F6FA]">
                          <Newspaper className="h-3.5 w-3.5 text-[#38BDF8]" />
                          Maç Haberleri
                        </div>
                        <div className="divide-y divide-[#1F2430]">
                          {deepReport.news.slice(0, 5).map((item, idx) => (
                            <div key={idx} className="py-2">
                              {item.url ? (
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-start gap-1 text-xs font-semibold text-[#F4F6FA] hover:text-[#22C55E] transition-colors"
                                >
                                  <span>{item.headline}</span>
                                  <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-[#5A6376]" />
                                </a>
                              ) : (
                                <div className="text-xs font-semibold text-[#F4F6FA]">
                                  {item.headline}
                                </div>
                              )}
                              {item.description && (
                                <p className="mt-0.5 line-clamp-2 text-[11px] text-[#8E97A8]">
                                  {item.description}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {/* TAB 4: AI TAKTİK RAPORU */}
          {activeTab === 'ai' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#1F2430] bg-[#08090C] p-3.5">
                <div>
                  <h3 className="text-sm font-bold text-[#F4F6FA]">
                    Yapay Zeka Taktik &amp; Değer Brifingi
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[#8E97A8]">
                    Dixon-Coles xG, puan durumu, son 5 maç ve H2H verilerini sentezleyerek yapılandırılmış rapor üretir.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAIComment}
                  disabled={aiLoading}
                  className="inline-flex h-8 items-center gap-1.5 rounded bg-[#22C55E] px-3.5 text-xs font-bold text-[#08090C] transition-colors hover:bg-[#22C55E]/90 disabled:opacity-50"
                >
                  {aiLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : aiComment ? (
                    <RefreshCw className="h-3.5 w-3.5" />
                  ) : (
                    <Cpu className="h-3.5 w-3.5" />
                  )}
                  {aiLoading
                    ? 'Analiz Ediliyor...'
                    : aiComment
                    ? 'Raporu Yenile'
                    : 'AI Taktik Raporu Üret'}
                </button>
              </div>

              {aiError && (
                <div className="rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs font-medium text-[#EF4444]">
                  {aiError}
                </div>
              )}

              {!aiComment && !aiLoading && !aiError && (
                <div className="rounded-md border border-[#1F2430] bg-[#08090C] px-6 py-10 text-center">
                  <Cpu className="mx-auto h-6 w-6 text-[#5A6376]" />
                  <div className="mt-2 text-sm font-bold text-[#F4F6FA]">
                    Rapor Henüz Oluşturulmadı
                  </div>
                  <p className="mx-auto mt-1 max-w-md text-[11.5px] text-[#8E97A8]">
                    &quot;AI Taktik Raporu Üret&quot; butonuna basarak bu maç için senaryo, ana tercih, sürpriz açı ve tuzak uyarısı çıkarabilirsin.
                  </p>
                </div>
              )}

              {aiComment && (
                <div className="space-y-3">
                  {/* Verdict Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#1F2430] bg-[#08090C] px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-[#22C55E]/40 bg-[#22C55E]/15 px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#22C55E]">
                        {aiComment.verdictBadge}
                      </span>
                      <span className="font-mono text-[11px] text-[#5A6376]">
                        Motor: {aiComment.engine}
                      </span>
                    </div>
                    {aiComment.warning && (
                      <span className="text-[11px] font-medium text-[#F59E0B]">
                        {aiComment.warning}
                      </span>
                    )}
                  </div>

                  {/* 4 Structured Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3.5">
                      <div className="mb-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#8E97A8]">
                        Maç Senaryosu
                      </div>
                      <p className="text-xs leading-relaxed text-[#F4F6FA]">
                        {aiComment.scenario}
                      </p>
                    </div>

                    <div className="rounded-md border border-[#1F2430] border-l-[3px] border-l-[#22C55E] bg-[#08090C] p-3.5">
                      <div className="mb-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#22C55E]">
                        Ana Tercih &amp; Değer
                      </div>
                      <p className="text-xs leading-relaxed text-[#F4F6FA]">
                        {aiComment.primaryPick}
                      </p>
                    </div>

                    <div className="rounded-md border border-[#1F2430] border-l-[3px] border-l-[#38BDF8] bg-[#08090C] p-3.5">
                      <div className="mb-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#38BDF8]">
                        Yüksek Oran / Sürpriz Açı
                      </div>
                      <p className="text-xs leading-relaxed text-[#F4F6FA]">
                        {aiComment.contrarianPick}
                      </p>
                    </div>

                    <div className="rounded-md border border-[#1F2430] border-l-[3px] border-l-[#EF4444] bg-[#08090C] p-3.5">
                      <div className="mb-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#EF4444]">
                        Tuzak &amp; Risk Uyarısı
                      </div>
                      <p className="text-xs leading-relaxed text-[#F4F6FA]">
                        {aiComment.trapWarning}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
