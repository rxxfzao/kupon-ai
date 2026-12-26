'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Sparkles,
  Flame,
  TrendingUp,
  TrendingDown,
  Minus,
  MapPin,
  ShieldAlert,
  Loader2,
  Plus,
  Check,
  BarChart3,
  Swords,
} from 'lucide-react';
import { CouponSelection, DeepMatchReport, Match } from '@/lib/types';

interface ProAnalysisModalProps {
  match: Match;
  selectedMarket?: string;
  onTogglePick: (sel: CouponSelection) => void;
  geminiKey: string;
  onClose: () => void;
}

function TrendBadge({ trend }: { trend: 'Yükselişte' | 'Stabil' | 'Düşüşte' }) {
  if (trend === 'Yükselişte') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
        <TrendingUp className="h-3 w-3" /> Yükselişte
      </span>
    );
  }
  if (trend === 'Düşüşte') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
        <TrendingDown className="h-3 w-3" /> Düşüşte
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-700/60 px-2 py-0.5 text-[10px] font-bold text-slate-300">
      <Minus className="h-3 w-3" /> Stabil
    </span>
  );
}

export default function ProAnalysisModal({
  match,
  selectedMarket,
  onTogglePick,
  geminiKey,
  onClose,
}: ProAnalysisModalProps) {
  const [report, setReport] = useState<DeepMatchReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(true);
  const [aiComment, setAiComment] = useState<string | null>(null);
  const [aiEngine, setAiEngine] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const matchName = `${match.homeTeam.shortName} - ${match.awayTeam.shortName}`;

  useEffect(() => {
    let active = true;
    async function load() {
      if (!match.espnEventId || !match.espnSport || !match.espnSlug) {
        setLoadingReport(false);
        return;
      }
      setLoadingReport(true);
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
            homeName: match.homeTeam.shortName,
            awayName: match.awayTeam.shortName,
            homeSeasonPpg: match.homeTeam.standing?.ppg,
            awaySeasonPpg: match.awayTeam.standing?.ppg,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as DeepMatchReport;
          if (active) setReport(data);
        }
      } finally {
        if (active) setLoadingReport(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [match]);

  const handleDeepAi = async () => {
    setLoadingAi(true);
    try {
      const res = await fetch('/api/ai-comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'match',
          match,
          deepReport: report,
          apiKey: geminiKey || undefined,
        }),
      });
      const data = await res.json();
      setAiComment(data.comment || 'Yorum alınamadı.');
      setAiEngine(data.engine || 'built-in');
    } catch {
      setAiComment('Bağlantı hatası oluştu.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handlePick = (market: string, odds: number, probability: number) => {
    onTogglePick({
      matchId: match.id,
      matchName,
      leagueName: match.leagueName,
      leagueFlag: match.leagueFlag,
      sport: match.sport,
      market,
      odds,
      probability,
      confidence:
        probability >= 64 ? 'Banko' : probability >= 53 ? 'Güçlü' : 'Değerli',
      matchDate: match.date,
    });
  };

  const hs = match.homeTeam.standing;
  const as = match.awayTeam.standing;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-[92vh] sm:h-auto sm:max-h-[90vh] w-full max-w-3xl flex-col rounded-t-3xl sm:rounded-2xl border border-slate-700 bg-[#0d1320] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 p-4 sm:p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>
                {match.leagueFlag} {match.leagueName}
              </span>
              <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                {match.analysis.dataQuality}
              </span>
              {report?.venue && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <MapPin className="h-3 w-3" /> {report.venue}
                </span>
              )}
            </div>
            <h2 className="mt-1 text-base sm:text-xl font-extrabold text-white">
              {match.homeTeam.name} vs {match.awayTeam.name}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs">
          {/* Sharp Alerts */}
          {report && report.sharpAlerts.length > 0 && (
            <div className="space-y-1.5">
              {report.sharpAlerts.map((alert, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-emerald-200 font-semibold"
                >
                  {alert}
                </div>
              ))}
            </div>
          )}

          {/* Motivation & Tactical Block */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-1">
                Taktik & Tempo Okuması
              </div>
              <p className="text-slate-300 leading-relaxed">
                {match.analysis.tacticalNote}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400 mb-1">
                Lig Sırası & Motivasyon
              </div>
              <p className="text-slate-300 leading-relaxed">
                {match.analysis.motivationNote}
              </p>
            </div>
          </div>

          {/* Season + Recent Head-to-Head Stat Comparison */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-bold text-slate-200 flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-emerald-400" />
                İstatistik Karşılaştırması
              </span>
              {loadingReport && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Loader2 className="h-3 w-3 animate-spin" /> Son 5 & H2H çekiliyor...
                </span>
              )}
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] gap-y-2 text-center items-center">
              <div className="font-bold text-emerald-300 text-left truncate">
                {match.homeTeam.shortName}
              </div>
              <div className="text-[10px] uppercase text-slate-500 px-2">Metrik</div>
              <div className="font-bold text-sky-300 text-right truncate">
                {match.awayTeam.shortName}
              </div>

              {hs && as && (
                <>
                  <div className="text-left font-semibold text-white">
                    {hs.rank}. sıra ({hs.points}p)
                  </div>
                  <div className="text-slate-400 px-2">Lig Sırası</div>
                  <div className="text-right font-semibold text-white">
                    {as.rank}. sıra ({as.points}p)
                  </div>

                  <div className="text-left font-semibold text-emerald-300">
                    {hs.goalsForPerGame.toFixed(2)}
                  </div>
                  <div className="text-slate-400 px-2">Maç Başı Atılan Gol</div>
                  <div className="text-right font-semibold text-sky-300">
                    {as.goalsForPerGame.toFixed(2)}
                  </div>

                  <div className="text-left font-semibold text-amber-300">
                    {hs.goalsAgainstPerGame.toFixed(2)}
                  </div>
                  <div className="text-slate-400 px-2">Maç Başı Yenilen Gol</div>
                  <div className="text-right font-semibold text-amber-300">
                    {as.goalsAgainstPerGame.toFixed(2)}
                  </div>
                </>
              )}

              {match.analysis.expectedHomeGoals !== undefined && (
                <>
                  <div className="text-left font-bold text-emerald-400">
                    {match.analysis.expectedHomeGoals.toFixed(2)} xG
                  </div>
                  <div className="text-slate-400 px-2">Dixon-Coles xG</div>
                  <div className="text-right font-bold text-sky-400">
                    {match.analysis.expectedAwayGoals?.toFixed(2)} xG
                  </div>
                </>
              )}

              {report && report.homeRecent.games.length > 0 && (
                <>
                  <div className="text-left font-semibold text-slate-200">
                    %{report.homeRecent.over25Rate}
                  </div>
                  <div className="text-slate-400 px-2">Son 5 Maç 2.5 Üst</div>
                  <div className="text-right font-semibold text-slate-200">
                    %{report.awayRecent.over25Rate}
                  </div>

                  <div className="text-left font-semibold text-slate-200">
                    %{report.homeRecent.bttsRate}
                  </div>
                  <div className="text-slate-400 px-2">Son 5 Maç KG Var</div>
                  <div className="text-right font-semibold text-slate-200">
                    %{report.awayRecent.bttsRate}
                  </div>

                  <div className="text-left">
                    <TrendBadge trend={report.homeRecent.trend} />
                  </div>
                  <div className="text-slate-400 px-2">Form Trendi</div>
                  <div className="text-right">
                    <TrendBadge trend={report.awayRecent.trend} />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Dixon-Coles Top 4 Most Likely Scores */}
          {match.sport === 'football' && match.analysis.topScores.length > 0 && (
            <div>
              <div className="mb-2 font-bold text-slate-200">
                Dixon-Coles En Olası Skor Matrisi
              </div>
              <div className="grid grid-cols-4 gap-2">
                {match.analysis.topScores.map((sc, idx) => (
                  <div
                    key={sc.score}
                    className={`rounded-xl border p-2.5 text-center ${
                      idx === 0
                        ? 'border-emerald-500/40 bg-emerald-500/15'
                        : 'border-slate-800 bg-slate-900/70'
                    }`}
                  >
                    <div className="text-base font-extrabold text-white">
                      {sc.score}
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-300">
                      %{sc.probability}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Full Market Probability & Kelly Table */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-bold text-slate-200">
                Tüm Marketler • Değer & Kelly Kasa Birimi
              </span>
              <span className="text-[10px] text-slate-400">
                Kupona eklemek için tıkla
              </span>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-900/90 text-[10px] uppercase text-slate-400 border-b border-slate-800">
                    <th className="py-2 px-3">Market</th>
                    <th className="py-2 px-2 text-center">Model %</th>
                    <th className="py-2 px-2 text-center">Oran</th>
                    <th className="py-2 px-2 text-center">Adil Oran</th>
                    <th className="py-2 px-2 text-center">Birim</th>
                    <th className="py-2 px-3 text-right">Kupon</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {match.analysis.marketTable.map((row) => {
                    const isSel = selectedMarket === row.market;
                    return (
                      <tr
                        key={row.market}
                        className={`hover:bg-slate-800/40 transition ${
                          isSel ? 'bg-emerald-500/10' : ''
                        }`}
                      >
                        <td className="py-2 px-3 font-semibold text-slate-100">
                          {row.market}
                        </td>
                        <td className="py-2 px-2 text-center font-bold text-emerald-300">
                          %{row.probability}
                        </td>
                        <td className="py-2 px-2 text-center font-bold text-white">
                          {row.odds.toFixed(2)}
                        </td>
                        <td className="py-2 px-2 text-center text-slate-400">
                          {row.fairOdds.toFixed(2)}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                            {row.kellyUnit}/10
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            onClick={() =>
                              handlePick(row.market, row.odds, row.probability)
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                              isSel
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-slate-800 text-slate-200 hover:bg-emerald-500 hover:text-slate-950'
                            }`}
                          >
                            {isSel ? (
                              <>
                                <Check className="h-3 w-3" /> Eklendi
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" /> Ekle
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

          {/* Last 5 Real Games for Both Teams */}
          {report &&
            (report.homeRecent.games.length > 0 ||
              report.awayRecent.games.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { name: match.homeTeam.shortName, prof: report.homeRecent },
                  { name: match.awayTeam.shortName, prof: report.awayRecent },
                ].map((side) => (
                  <div
                    key={side.name}
                    className="rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-bold text-slate-200">
                        {side.name} — Son 5 Maç
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Ort: {side.prof.avgGoalsFor} / {side.prof.avgGoalsAgainst}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {side.prof.games.map((g, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="truncate text-slate-300">
                            {g.atVs} {g.opponent}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-bold text-white">{g.score}</span>
                            <span
                              className={`inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold ${
                                g.result === 'G'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : g.result === 'B'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-rose-500/20 text-rose-400'
                              }`}
                            >
                              {g.result}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

          {/* H2H History */}
          {report && report.h2hGames.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-200 flex items-center gap-1.5">
                  <Swords className="h-4 w-4 text-amber-400" />
                  Kafa Kafaya (H2H) • {report.h2hSummary}
                </span>
                {report.h2hAvgGoals !== undefined && (
                  <span className="text-[11px] text-emerald-300 font-semibold">
                    Ort. {report.h2hAvgGoals} gol • 2.5 Üst %{report.h2hOver25Rate}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {report.h2hGames.map((h, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="text-slate-400">{h.title}: </span>
                    <strong className="text-white">{h.score}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Gemini Deep Pundit Button & Output */}
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-indigo-200 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-indigo-400" />
                  AI Baş Analist Raporu
                </div>
                <p className="text-[11px] text-slate-400">
                  Yukarıdaki tüm gerçek lig, son 5 maç ve H2H verilerini tek raporda sentezler.
                </p>
              </div>
              <button
                onClick={handleDeepAi}
                disabled={loadingAi}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-400 transition disabled:opacity-50 cursor-pointer"
              >
                {loadingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Flame className="h-3.5 w-3.5" />
                )}
                {geminiKey ? 'Gemini 2.5 ile Yorumla' : 'Pro Raporu Üret'}
              </button>
            </div>

            {aiComment && (
              <div className="rounded-xl border border-indigo-500/25 bg-[#0a0f1d] p-3.5 text-slate-200 whitespace-pre-line leading-relaxed">
                <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-indigo-300">
                  <span>Keskin Analiz Çıktısı</span>
                  <span>
                    {aiEngine === 'gemini-2.5-flash'
                      ? '⚡ Gemini 2.5 Flash'
                      : '📊 Dixon-Coles Pro Motoru'}
                  </span>
                </div>
                {aiComment}
              </div>
            )}
          </div>

          {/* Risk Warning */}
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-amber-200/90">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
            <span>{match.analysis.riskWarning}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
