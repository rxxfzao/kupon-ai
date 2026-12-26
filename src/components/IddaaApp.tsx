'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Search,
  RefreshCw,
  Settings,
  Flame,
  Trophy,
  History,
  Wand2,
  X,
  CheckCircle2,
  XCircle,
  Clock,
  Trash2,
  ShieldAlert,
} from 'lucide-react';
import { CouponSelection, Match, SavedCoupon, SportType } from '@/lib/types';
import MatchCard from './MatchCard';
import CouponDrawer from './CouponDrawer';

interface IddaaAppProps {
  initialMatches: Match[];
  initialSource: 'live-espn' | 'fallback';
  initialFetchedAt: string;
}

type ActiveTab = 'bulten' | 'banko' | 'gecmis';
type QuickFilter = 'all' | 'live' | 'banko' | 'over25' | 'btts';

const STORAGE_COUPONS_KEY = 'kuponai_saved_coupons_v1';
const STORAGE_GEMINI_KEY = 'kuponai_gemini_key_v1';

export default function IddaaApp({
  initialMatches,
  initialSource,
  initialFetchedAt,
}: IddaaAppProps) {
  const [matches, setMatches] = useState<Match[]>(initialMatches);
  const [source, setSource] = useState(initialSource);
  const [fetchedAt, setFetchedAt] = useState(initialFetchedAt);
  const [refreshing, setRefreshing] = useState(false);

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState<ActiveTab>('bulten');
  const [sportFilter, setSportFilter] = useState<'all' | SportType>('all');
  const [leagueFilter, setLeagueFilter] = useState<string>('all');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Coupon state
  const [selections, setSelections] = useState<CouponSelection[]>([]);
  const [stake, setStake] = useState<number>(100);
  const [savedCoupons, setSavedCoupons] = useState<SavedCoupon[]>([]);

  // Settings modal (Optional free Gemini key)
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [geminiKey, setGeminiKey] = useState('');
  const [tempKey, setTempKey] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_COUPONS_KEY);
      if (raw) setSavedCoupons(JSON.parse(raw));
      const key = localStorage.getItem(STORAGE_GEMINI_KEY) || '';
      setGeminiKey(key);
      setTempKey(key);
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistCoupons = (next: SavedCoupon[]) => {
    setSavedCoupons(next);
    try {
      localStorage.setItem(STORAGE_COUPONS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/matches');
      const data = await res.json();
      if (Array.isArray(data.matches)) {
        setMatches(data.matches);
        setSource(data.source);
        setFetchedAt(data.fetchedAt);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleTogglePick = (sel: CouponSelection) => {
    setSelections((prev) => {
      const existing = prev.find((p) => p.matchId === sel.matchId);
      if (existing && existing.market === sel.market) {
        return prev.filter((p) => p.matchId !== sel.matchId);
      }
      if (existing) {
        return prev.map((p) => (p.matchId === sel.matchId ? sel : p));
      }
      return [...prev, sel];
    });
  };

  const handleAutoBuildCoupon = (mode: 'banko' | 'surpriz') => {
    const eligible = matches.filter((m) => m.status !== 'finished');
    if (eligible.length === 0) return;

    let picks: CouponSelection[] = [];
    if (mode === 'banko') {
      const sorted = [...eligible].sort(
        (a, b) => b.analysis.bestPick.probability - a.analysis.bestPick.probability
      );
      picks = sorted.slice(0, 3).map((m) => ({
        matchId: m.id,
        matchName: `${m.homeTeam.shortName} - ${m.awayTeam.shortName}`,
        leagueName: m.leagueName,
        leagueFlag: m.leagueFlag,
        sport: m.sport,
        market: m.analysis.bestPick.market,
        odds: m.analysis.bestPick.odds,
        probability: m.analysis.bestPick.probability,
        confidence: m.analysis.bestPick.confidence,
        matchDate: m.date,
      }));
    } else {
      const sorted = [...eligible].sort((a, b) => {
        const edgeA = a.analysis.bestPick.odds * (a.analysis.bestPick.probability / 100);
        const edgeB = b.analysis.bestPick.odds * (b.analysis.bestPick.probability / 100);
        return edgeB - edgeA;
      });
      picks = sorted.slice(0, 4).map((m) => {
        const alt =
          m.analysis.alternativePicks.find((p) => p.odds >= 1.85) ??
          m.analysis.bestPick;
        return {
          matchId: m.id,
          matchName: `${m.homeTeam.shortName} - ${m.awayTeam.shortName}`,
          leagueName: m.leagueName,
          leagueFlag: m.leagueFlag,
          sport: m.sport,
          market: alt.market,
          odds: alt.odds,
          probability: alt.probability,
          confidence: alt.confidence,
          matchDate: m.date,
        };
      });
    }
    setSelections(picks);
  };

  const handleSaveCoupon = (name: string, totalOdds: number) => {
    const item: SavedCoupon = {
      id: `${Date.now()}`,
      name,
      createdAt: new Date().toISOString(),
      stake,
      totalOdds,
      selections: [...selections],
      status: 'bekliyor',
    };
    persistCoupons([item, ...savedCoupons]);
  };

  const updateCouponStatus = (id: string, status: SavedCoupon['status']) => {
    persistCoupons(
      savedCoupons.map((c) => (c.id === id ? { ...c, status } : c))
    );
  };

  const deleteSavedCoupon = (id: string) => {
    persistCoupons(savedCoupons.filter((c) => c.id !== id));
  };

  const availableLeagues = useMemo(() => {
    const map = new Map<string, { id: string; name: string; flag: string; count: number }>();
    for (const m of matches) {
      if (sportFilter !== 'all' && m.sport !== sportFilter) continue;
      const prev = map.get(m.leagueId);
      if (prev) prev.count++;
      else map.set(m.leagueId, { id: m.leagueId, name: m.leagueName, flag: m.leagueFlag, count: 1 });
    }
    return Array.from(map.values());
  }, [matches, sportFilter]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (sportFilter !== 'all' && m.sport !== sportFilter) return false;
      if (leagueFilter !== 'all' && m.leagueId !== leagueFilter) return false;
      if (quickFilter === 'live' && m.status !== 'live') return false;
      if (quickFilter === 'banko' && m.analysis.bestPick.confidence !== 'Banko')
        return false;
      if (quickFilter === 'over25' && (m.analysis.over25Prob ?? 0) < 55)
        return false;
      if (quickFilter === 'btts' && (m.analysis.bttsProb ?? 0) < 54)
        return false;
      if (q) {
        const hay = `${m.homeTeam.name} ${m.awayTeam.name} ${m.leagueName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, sportFilter, leagueFilter, quickFilter, searchQuery]);

  const topBankoMatches = useMemo(() => {
    return [...matches]
      .filter((m) => m.status !== 'finished')
      .sort((a, b) => b.analysis.bestPick.probability - a.analysis.bestPick.probability)
      .slice(0, 10);
  }, [matches]);

  const historyStats = useMemo(() => {
    let won = 0;
    let lost = 0;
    let net = 0;
    for (const c of savedCoupons) {
      if (c.status === 'tuttu') {
        won++;
        net += Math.round(c.stake * c.totalOdds - c.stake);
      } else if (c.status === 'yattı') {
        lost++;
        net -= c.stake;
      }
    }
    return { won, lost, net };
  }, [savedCoupons]);

  const selectionMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of selections) m.set(s.matchId, s.market);
    return m;
  }, [selections]);

  return (
    <div className="min-h-screen pb-28 lg:pb-12">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 shadow-lg shadow-emerald-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white leading-none">
                Kupon<span className="text-emerald-400">AI</span>
              </h1>
              <span className="text-[11px] text-slate-400">
                {source === 'live-espn'
                  ? `Canlı Bülten • ${matches.length} Maç`
                  : 'Demo Bülten (Çevrimdışı)'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-white transition cursor-pointer"
              title="Bülteni Güncelle"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-emerald-400' : ''}`}
              />
              <span className="hidden sm:inline">Güncelle</span>
            </button>

            <button
              onClick={() => setSettingsOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                geminiKey
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {geminiKey ? 'Gemini Aktif' : 'AI Ayarı'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pt-5">
        {/* Hero Quick AI Generator Banner */}
        <div className="mb-5 rounded-2xl border border-emerald-500/25 bg-gradient-to-r from-emerald-950/60 via-slate-900/90 to-indigo-950/50 p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 mb-2">
                <Wand2 className="h-3 w-3" /> Arkadaş Grubu Modu • 0 TL
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Tek tıkla AI Kuponu oluştur, WhatsApp grubuna at!
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Poisson gol beklentisi (xG), son form ve oran dengesiyle otomatik analiz.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                onClick={() => handleAutoBuildCoupon('banko')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition cursor-pointer"
              >
                <Flame className="h-4 w-4" /> 3&apos;lü Banko Kupon Kur
              </button>
              <button
                onClick={() => handleAutoBuildCoupon('surpriz')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-3.5 py-2.5 text-xs font-bold text-indigo-200 hover:bg-indigo-500/30 transition cursor-pointer"
              >
                <Sparkles className="h-4 w-4" /> 4&apos;lü Yüksek Oran Kur
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab('bulten')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'bulten'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
            }`}
          >
            <Trophy className="h-4 w-4" /> Bülten ({matches.length})
          </button>
          <button
            onClick={() => setActiveTab('banko')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'banko'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
            }`}
          >
            <Flame className="h-4 w-4" /> Günün Bankoları
          </button>
          <button
            onClick={() => setActiveTab('gecmis')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'gecmis'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
            }`}
          >
            <History className="h-4 w-4" /> Kayıtlı Kuponlar ({savedCoupons.length})
          </button>
        </div>

        {/* Two Column Layout: Matches + Coupon Sidebar */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Left Column */}
          <div className="w-full flex-1 min-w-0">
            {activeTab === 'bulten' && (
              <>
                {/* Filter Bar */}
                <div className="mb-4 space-y-3 rounded-2xl border border-slate-800/80 bg-[#111827]/70 p-3.5">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    {/* Search */}
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        placeholder="Takım veya lig ara (ör. Galatasaray, Arsenal, NBA)..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-emerald-500"
                      />
                    </div>

                    {/* Sport Switch */}
                    <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1">
                      {[
                        { id: 'all', label: 'Tümü' },
                        { id: 'football', label: '⚽ Futbol' },
                        { id: 'basketball', label: '🏀 Basket' },
                      ].map((s) => (
                        <button
                          key={s.id}
                          onClick={() => {
                            setSportFilter(s.id as 'all' | SportType);
                            setLeagueFilter('all');
                          }}
                          className={`rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                            sportFilter === s.id
                              ? 'bg-emerald-500 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick AI Filters */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'all', label: 'Tümü' },
                      { id: 'live', label: '🔴 Canlı' },
                      { id: 'banko', label: '🔥 Bankolar' },
                      { id: 'over25', label: '⚽ 2.5 Üst Adayları' },
                      { id: 'btts', label: '🎯 KG Var Adayları' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setQuickFilter(f.id as QuickFilter)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          quickFilter === f.id
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* League Pills */}
                  {availableLeagues.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        onClick={() => setLeagueFilter('all')}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
                          leagueFilter === 'all'
                            ? 'bg-slate-700 text-white'
                            : 'bg-slate-900/80 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Tüm Ligler
                      </button>
                      {availableLeagues.map((lg) => (
                        <button
                          key={lg.id}
                          onClick={() => setLeagueFilter(lg.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
                            leagueFilter === lg.id
                              ? 'bg-slate-700 text-white'
                              : 'bg-slate-900/80 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {lg.flag} {lg.name} ({lg.count})
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Match List */}
                {filteredMatches.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-[#111827]/70 p-10 text-center text-sm text-slate-400">
                    Seçtiğin filtrelere uygun maç bulunamadı. Filtreleri sıfırlamayı dene.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredMatches.map((match) => (
                      <MatchCard
                        key={match.id}
                        match={match}
                        selectedMarket={selectionMap.get(match.id)}
                        onTogglePick={handleTogglePick}
                        geminiKey={geminiKey}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {activeTab === 'banko' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-xs text-emerald-200">
                  İstatistiksel olasılığı en yüksek <strong>ilk 10 maç</strong> sıralandı. Oran/olasılık dengesine göre kuponuna ekleyebilirsin.
                </div>
                {topBankoMatches.map((match) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    selectedMarket={selectionMap.get(match.id)}
                    onTogglePick={handleTogglePick}
                    geminiKey={geminiKey}
                  />
                ))}
              </div>
            )}

            {activeTab === 'gecmis' && (
              <div className="space-y-4">
                {/* Group Stats Summary */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-slate-800 bg-[#111827] p-3.5 text-center">
                    <span className="text-[11px] text-slate-400 block">Tutan</span>
                    <span className="text-xl font-extrabold text-emerald-400">
                      {historyStats.won}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-[#111827] p-3.5 text-center">
                    <span className="text-[11px] text-slate-400 block">Yatan</span>
                    <span className="text-xl font-extrabold text-rose-400">
                      {historyStats.lost}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-[#111827] p-3.5 text-center">
                    <span className="text-[11px] text-slate-400 block">Net Kasa</span>
                    <span
                      className={`text-xl font-extrabold ${
                        historyStats.net >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {historyStats.net >= 0 ? '+' : ''}
                      {historyStats.net.toLocaleString('tr-TR')} TL
                    </span>
                  </div>
                </div>

                {savedCoupons.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
                    Henüz kayıtlı kupon yok. Kuponunu hazırlayıp &quot;Kuponu Kaydet&quot; butonuna bas, arkadaş grubunun kasa takibini burada tut!
                  </div>
                ) : (
                  <div className="space-y-3">
                    {savedCoupons.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-2xl border border-slate-800 bg-[#111827] p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h3 className="font-bold text-sm text-white">
                              {c.name}
                            </h3>
                            <span className="text-[11px] text-slate-400">
                              {new Date(c.createdAt).toLocaleString('tr-TR')} •{' '}
                              {c.stake} TL →{' '}
                              <strong className="text-emerald-400">
                                {Math.round(c.stake * c.totalOdds).toLocaleString('tr-TR')} TL
                              </strong>{' '}
                              (Oran: {c.totalOdds.toFixed(2)})
                            </span>
                          </div>
                          <button
                            onClick={() => deleteSavedCoupon(c.id)}
                            className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                            aria-label="Kuponu sil"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="space-y-1">
                          {c.selections.map((s) => (
                            <div
                              key={s.matchId}
                              className="flex items-center justify-between text-xs text-slate-300 bg-slate-900/70 rounded-lg px-2.5 py-1.5"
                            >
                              <span>
                                {s.leagueFlag} {s.matchName}
                              </span>
                              <span className="font-semibold text-emerald-300">
                                {s.market} ({s.odds.toFixed(2)})
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => updateCouponStatus(c.id, 'bekliyor')}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              c.status === 'bekliyor'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5" /> Bekliyor
                          </button>
                          <button
                            onClick={() => updateCouponStatus(c.id, 'tuttu')}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              c.status === 'tuttu'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Tuttu
                          </button>
                          <button
                            onClick={() => updateCouponStatus(c.id, 'yattı')}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              c.status === 'yattı'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            <XCircle className="h-3.5 w-3.5" /> Yattı
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Responsible Gaming Footer */}
            <footer className="mt-8 rounded-xl border border-slate-800/70 bg-slate-900/40 p-3.5 text-[11px] text-slate-500 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
              <p>
                <strong>18+ Sorumlu Oyun Uyarısı:</strong> KuponAI yalnızca istatistiksel veri ve yapay zeka tabanlı olasılık analizi sunar, kesin kazanç garantisi vermez. Bülten son güncelleme:{' '}
                {new Date(fetchedAt).toLocaleTimeString('tr-TR')}.
              </p>
            </footer>
          </div>

          {/* Right Column: Coupon Drawer */}
          <CouponDrawer
            selections={selections}
            stake={stake}
            onStakeChange={setStake}
            onRemove={(id) =>
              setSelections((prev) => prev.filter((p) => p.matchId !== id))
            }
            onClear={() => setSelections([])}
            onSaveCoupon={handleSaveCoupon}
            geminiKey={geminiKey}
          />
        </div>
      </main>

      {/* Settings Modal (Optional Free Gemini Key) */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#111827] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                AI Motoru Ayarları (Opsiyonel)
              </h3>
              <button
                onClick={() => setSettingsOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Uygulama anahtarsız olarak dahili <strong>Poisson + Form AI</strong> motoruyla 0 TL çalışır. İstersen{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 underline"
              >
                Google AI Studio
              </a>
              &apos;dan ücretsiz <strong>Gemini API Key</strong> alıp aşağıya yapıştırarak maç ve kupon yorumlarını direkt Gemini 2.5 Flash&apos;a yazdırabilirsin. Anahtar sadece kendi tarayıcında saklanır.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Gemini API Key (Ücretsiz Katman)
              </label>
              <input
                type="password"
                placeholder="AIzaSy..."
                value={tempKey}
                onChange={(e) => setTempKey(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setTempKey('');
                  setGeminiKey('');
                  localStorage.removeItem(STORAGE_GEMINI_KEY);
                  setSettingsOpen(false);
                }}
                className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Anahtarı Sil
              </button>
              <button
                onClick={() => {
                  const trimmed = tempKey.trim();
                  setGeminiKey(trimmed);
                  if (trimmed) localStorage.setItem(STORAGE_GEMINI_KEY, trimmed);
                  else localStorage.removeItem(STORAGE_GEMINI_KEY);
                  setSettingsOpen(false);
                }}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
              >
                Kaydet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
