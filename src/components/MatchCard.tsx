'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  Plus,
  Check,
  Flame,
  BarChart3,
} from 'lucide-react';
import { AIPick, CouponSelection, Match } from '@/lib/types';
import ProAnalysisModal from './ProAnalysisModal';

interface MatchCardProps {
  match: Match;
  selectedMarket?: string;
  onTogglePick: (selection: CouponSelection) => void;
  geminiKey: string;
}

function formatMatchTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('tr-TR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function FormBadges({ form }: { form: string }) {
  const clean = form.toUpperCase().replace(/[^WDL]/g, '').slice(-5);
  if (!clean) return null;
  return (
    <div className="flex items-center gap-0.5">
      {clean.split('').map((c, idx) => {
        const cls =
          c === 'W'
            ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
            : c === 'D'
            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
            : 'bg-rose-500/20 text-rose-400 border-rose-500/30';
        const label = c === 'W' ? 'G' : c === 'D' ? 'B' : 'M';
        return (
          <span
            key={idx}
            className={`inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold border ${cls}`}
          >
            {label}
          </span>
        );
      })}
    </div>
  );
}

function ConfidenceBadge({ confidence }: { confidence: AIPick['confidence'] }) {
  const styles: Record<AIPick['confidence'], string> = {
    Banko: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    Güçlü: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    Değerli: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    Sürpriz: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${styles[confidence]}`}
    >
      {confidence === 'Banko' && <Flame className="h-3 w-3" />}
      {confidence}
    </span>
  );
}

export default function MatchCard({
  match,
  selectedMarket,
  onTogglePick,
  geminiKey,
}: MatchCardProps) {
  const [proOpen, setProOpen] = useState(false);

  const matchName = `${match.homeTeam.shortName} - ${match.awayTeam.shortName}`;

  const handleSelect = (
    market: string,
    odds: number,
    probability: number,
    confidence: AIPick['confidence'] = 'Değerli'
  ) => {
    onTogglePick({
      matchId: match.id,
      matchName,
      leagueName: match.leagueName,
      leagueFlag: match.leagueFlag,
      sport: match.sport,
      market,
      odds,
      probability,
      confidence,
      matchDate: match.date,
    });
  };

  const quickMarkets =
    match.sport === 'football'
      ? [
          {
            label: 'MS 1',
            odds: match.odds.home,
            prob: match.analysis.homeWinProb,
          },
          {
            label: 'MS X',
            odds: match.odds.draw ?? 3.3,
            prob: match.analysis.drawProb,
          },
          {
            label: 'MS 2',
            odds: match.odds.away,
            prob: match.analysis.awayWinProb,
          },
          {
            label: '2.5 Üst',
            odds: match.odds.over25 ?? 1.85,
            prob: match.analysis.over25Prob ?? 52,
          },
          {
            label: 'KG Var',
            odds: match.odds.bttsYes ?? 1.8,
            prob: match.analysis.bttsProb ?? 52,
          },
        ]
      : [
          {
            label: `MS 1 (${match.homeTeam.shortName})`,
            odds: match.odds.home,
            prob: match.analysis.homeWinProb,
          },
          {
            label: `MS 2 (${match.awayTeam.shortName})`,
            odds: match.odds.away,
            prob: match.analysis.awayWinProb,
          },
          {
            label: `${match.odds.totalLine ?? 220.5} Üst`,
            odds: 1.85,
            prob: 53,
          },
        ];

  const best = match.analysis.bestPick;
  const isBestSelected = selectedMarket === best.market;

  return (
    <>
      <div className="rounded-2xl border border-slate-800/90 bg-[#111827]/90 p-4 shadow-lg transition hover:border-slate-700">
        {/* Top Row: League & Time/Live */}
        <div className="mb-3 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-400 min-w-0">
            <span>{match.leagueFlag}</span>
            <span className="font-medium text-slate-300 truncate">
              {match.leagueName}
            </span>
            {match.homeTeam.standing && (
              <span className="hidden sm:inline-block rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-emerald-300 font-semibold">
                PRO VERİ
              </span>
            )}
          </div>

          {match.status === 'live' ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rose-500/20 px-2.5 py-0.5 font-semibold text-rose-400 border border-rose-500/30">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
              CANLI {match.statusDetail ? `• ${match.statusDetail}` : ''}
            </span>
          ) : match.status === 'finished' ? (
            <span className="shrink-0 rounded-full bg-slate-800 px-2.5 py-0.5 text-slate-400 font-medium">
              MS • {match.statusDetail}
            </span>
          ) : (
            <span className="shrink-0 text-slate-400 font-medium">
              {formatMatchTime(match.date)}
            </span>
          )}
        </div>

        {/* Teams & Score */}
        <div className="mb-3.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Home */}
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2">
              {match.homeTeam.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={match.homeTeam.logo}
                  alt={match.homeTeam.shortName}
                  className="h-6 w-6 shrink-0 object-contain"
                />
              ) : (
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-emerald-400">
                  {match.homeTeam.shortName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <span className="truncate font-semibold text-sm sm:text-base text-slate-100">
                {match.homeTeam.shortName}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pl-8">
              {match.homeTeam.standing && (
                <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                  {match.homeTeam.standing.rank}. sıra
                </span>
              )}
              {match.homeTeam.standing && (
                <span className="text-[10px] text-slate-400">
                  {match.homeTeam.standing.goalsForPerGame.toFixed(1)}G/m
                </span>
              )}
              <FormBadges form={match.homeTeam.form} />
            </div>
          </div>

          {/* Center VS / Score */}
          <div className="flex flex-col items-center justify-center px-2">
            {match.status !== 'upcoming' ? (
              <div className="rounded-lg bg-slate-900/90 border border-slate-700 px-3 py-1 text-base font-bold tracking-wider text-white">
                {match.homeScore ?? 0} - {match.awayScore ?? 0}
              </div>
            ) : (
              <div className="text-center">
                <span className="text-[10px] uppercase tracking-wider text-slate-500 block">
                  Dixon-Coles
                </span>
                <span className="text-sm font-extrabold text-emerald-400">
                  {match.analysis.predictedScore}
                </span>
                {match.analysis.expectedHomeGoals !== undefined && (
                  <span className="block text-[10px] text-slate-400">
                    {match.analysis.expectedHomeGoals.toFixed(1)} -{' '}
                    {match.analysis.expectedAwayGoals?.toFixed(1)} xG
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Away */}
          <div className="flex flex-col items-end gap-1 min-w-0">
            <div className="flex items-center gap-2 max-w-full">
              <span className="truncate font-semibold text-sm sm:text-base text-slate-100 text-right">
                {match.awayTeam.shortName}
              </span>
              {match.awayTeam.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={match.awayTeam.logo}
                  alt={match.awayTeam.shortName}
                  className="h-6 w-6 shrink-0 object-contain"
                />
              ) : (
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-sky-400">
                  {match.awayTeam.shortName.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5 pr-8">
              <FormBadges form={match.awayTeam.form} />
              {match.awayTeam.standing && (
                <span className="text-[10px] text-slate-400">
                  {match.awayTeam.standing.goalsForPerGame.toFixed(1)}G/m
                </span>
              )}
              {match.awayTeam.standing && (
                <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                  {match.awayTeam.standing.rank}. sıra
                </span>
              )}
            </div>
          </div>
        </div>

        {/* AI Best Pick Highlight Box */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-emerald-200/80">
                  AI Önerisi:
                </span>
                <span className="text-sm font-bold text-white">
                  {best.market}
                </span>
                <ConfidenceBadge confidence={best.confidence} />
                <span className="rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                  {best.kellyUnit}/10 Birim
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                Model: <strong className="text-emerald-300">%{best.probability}</strong> • Oran:{' '}
                <strong className="text-slate-200">{best.odds.toFixed(2)}</strong>
                {match.sport === 'football' && (
                  <span className="ml-1.5 text-slate-400">
                    • 2.5Ü %{match.analysis.over25Prob} • KG %{match.analysis.bttsProb}
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            onClick={() =>
              handleSelect(best.market, best.odds, best.probability, best.confidence)
            }
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              isBestSelected
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/30'
            }`}
          >
            {isBestSelected ? (
              <>
                <Check className="h-3.5 w-3.5" /> Kuponda
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" /> {best.odds.toFixed(2)}
              </>
            )}
          </button>
        </div>

        {/* Quick Odds Buttons */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 mb-2.5">
          {quickMarkets.map((m) => {
            const active = selectedMarket === m.label;
            return (
              <button
                key={m.label}
                onClick={() => handleSelect(m.label, m.odds, m.prob)}
                className={`flex flex-col items-center justify-center rounded-lg border py-1.5 px-1 text-center transition cursor-pointer ${
                  active
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600 hover:bg-slate-800/80'
                }`}
              >
                <span className="text-[10px] text-slate-400 truncate max-w-full">
                  {m.label}
                </span>
                <span className="text-xs font-bold">{m.odds.toFixed(2)}</span>
              </button>
            );
          })}
        </div>

        {/* Pro Analysis Report Trigger */}
        <button
          onClick={() => setProOpen(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 py-2 text-xs font-bold text-indigo-300 hover:bg-indigo-500/20 hover:text-white transition cursor-pointer"
        >
          <BarChart3 className="h-3.5 w-3.5" />
          Pro Maç Analiz Raporu (Son 5 Skor • H2H • Skor Matrisi • Kelly)
        </button>
      </div>

      {proOpen && (
        <ProAnalysisModal
          match={match}
          selectedMarket={selectedMarket}
          onTogglePick={onTogglePick}
          geminiKey={geminiKey}
          onClose={() => setProOpen(false)}
        />
      )}
    </>
  );
}
