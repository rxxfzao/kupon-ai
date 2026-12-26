'use client';

import React from 'react';
import { ChevronRight } from 'lucide-react';
import { AIPick, CouponSelection, Match, MarketRow } from '@/lib/types';

export interface MatchRowProps {
  match: Match;
  selectedSelection?: CouponSelection;
  onTogglePick: (
    match: Match,
    market: string,
    odds: number,
    probability: number,
    confidence: AIPick['confidence'],
    isCustomOdd?: boolean
  ) => void;
  onOpenReport: (match: Match) => void;
}

interface InlineOddCell {
  key: string;
  shortLabel: string;
  market: string;
  odds: number;
  probability: number;
  confidence: AIPick['confidence'];
  isBestPick: boolean;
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

function deriveConfidence(prob: number): AIPick['confidence'] {
  if (prob >= 64) return 'Banko';
  if (prob >= 55) return 'Güçlü';
  if (prob >= 45) return 'Değerli';
  return 'Sürpriz';
}

function normalizeKey(market: string): string {
  const m = market.toLowerCase();
  if (m.includes('ms 1') || m === '1') return 'ms1';
  if (m.includes('beraber') || m.includes('ms x') || m === 'x') return 'msx';
  if (m.includes('ms 2') || m === '2') return 'ms2';
  if (m.includes('2.5 üst') || m.includes('2,5 üst')) return 'o25';
  if (m.includes('kg var')) return 'btts';
  if (m.includes('üst') && !m.includes('1.5') && !m.includes('3.5') && !m.includes('0.5')) {
    return 'over';
  }
  return m;
}

function findRow(rows: MarketRow[], predicate: (m: string) => boolean): MarketRow | undefined {
  return rows.find((r) => predicate(r.market.toLowerCase()));
}

function buildInlineOdds(match: Match): InlineOddCell[] {
  const rows = match.analysis.marketTable;
  const bestKey = normalizeKey(match.analysis.bestPick.market);

  if (match.sport === 'basketball') {
    const rHome = findRow(rows, (m) => m.includes('ms 1'));
    const rAway = findRow(rows, (m) => m.includes('ms 2'));
    const rOver = findRow(rows, (m) => m.includes('üst'));
    const totalLine = match.odds.totalLine ?? 220.5;

    const cells: Array<Omit<InlineOddCell, 'isBestPick'>> = [
      {
        key: 'ms1',
        shortLabel: 'MS 1',
        market: rHome?.market ?? `MS 1 (${match.homeTeam.shortName})`,
        odds: rHome?.odds ?? match.odds.home,
        probability: rHome?.probability ?? match.analysis.homeWinProb,
        confidence: deriveConfidence(rHome?.probability ?? match.analysis.homeWinProb),
      },
      {
        key: 'ms2',
        shortLabel: 'MS 2',
        market: rAway?.market ?? `MS 2 (${match.awayTeam.shortName})`,
        odds: rAway?.odds ?? match.odds.away,
        probability: rAway?.probability ?? match.analysis.awayWinProb,
        confidence: deriveConfidence(rAway?.probability ?? match.analysis.awayWinProb),
      },
      {
        key: 'over',
        shortLabel: `${totalLine}Ü`,
        market: rOver?.market ?? `${totalLine} Üst`,
        odds: rOver?.odds ?? 1.85,
        probability: rOver?.probability ?? 52,
        confidence: deriveConfidence(rOver?.probability ?? 52),
      },
    ];

    return cells.map((c) => ({
      ...c,
      isBestPick: bestKey === c.key || match.analysis.bestPick.market === c.market,
    }));
  }

  const rHome = findRow(rows, (m) => m.includes('ms 1'));
  const rDraw = findRow(rows, (m) => m.includes('beraber') || m.includes('ms x') || m === 'x');
  const rAway = findRow(rows, (m) => m.includes('ms 2'));
  const rO25 = findRow(rows, (m) => m.includes('2.5 üst'));
  const rBtts = findRow(rows, (m) => m.includes('kg var'));

  const cells: Array<Omit<InlineOddCell, 'isBestPick'>> = [
    {
      key: 'ms1',
      shortLabel: 'MS 1',
      market: rHome?.market ?? `MS 1 (${match.homeTeam.shortName})`,
      odds: rHome?.odds ?? match.odds.home,
      probability: rHome?.probability ?? match.analysis.homeWinProb,
      confidence: deriveConfidence(rHome?.probability ?? match.analysis.homeWinProb),
    },
    {
      key: 'msx',
      shortLabel: 'X',
      market: rDraw?.market ?? 'Beraberlik (X)',
      odds: rDraw?.odds ?? match.odds.draw ?? 3.4,
      probability: rDraw?.probability ?? match.analysis.drawProb,
      confidence: deriveConfidence(rDraw?.probability ?? match.analysis.drawProb),
    },
    {
      key: 'ms2',
      shortLabel: 'MS 2',
      market: rAway?.market ?? `MS 2 (${match.awayTeam.shortName})`,
      odds: rAway?.odds ?? match.odds.away,
      probability: rAway?.probability ?? match.analysis.awayWinProb,
      confidence: deriveConfidence(rAway?.probability ?? match.analysis.awayWinProb),
    },
    {
      key: 'o25',
      shortLabel: '2.5Ü',
      market: rO25?.market ?? '2.5 Üst',
      odds: rO25?.odds ?? match.odds.over25 ?? 1.85,
      probability: rO25?.probability ?? match.analysis.over25Prob ?? 50,
      confidence: deriveConfidence(rO25?.probability ?? match.analysis.over25Prob ?? 50),
    },
    {
      key: 'btts',
      shortLabel: 'KGV',
      market: rBtts?.market ?? 'KG Var',
      odds: rBtts?.odds ?? match.odds.bttsYes ?? 1.8,
      probability: rBtts?.probability ?? match.analysis.bttsProb ?? 50,
      confidence: deriveConfidence(rBtts?.probability ?? match.analysis.bttsProb ?? 50),
    },
  ];

  return cells.map((c) => ({
    ...c,
    isBestPick: bestKey === c.key || match.analysis.bestPick.market === c.market,
  }));
}

function formatTimeCell(match: Match): { dayLabel: string; timeLabel: string } {
  if (match.status === 'live') {
    const clean = match.statusDetail
      .replace(/canlı/i, '')
      .replace(/live/i, '')
      .trim();
    return { dayLabel: 'CANLI', timeLabel: clean || "45'" };
  }

  const d = new Date(match.date);
  if (Number.isNaN(d.getTime())) {
    return match.status === 'finished'
      ? { dayLabel: 'MS', timeLabel: 'Bitti' }
      : { dayLabel: 'Yakında', timeLabel: '--:--' };
  }

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startTarget - startToday) / 86_400_000);

  let dayLabel: string;
  if (diffDays === 0) dayLabel = 'Bugün';
  else if (diffDays === 1) dayLabel = 'Yarın';
  else if (diffDays === -1) dayLabel = 'Dün';
  else dayLabel = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

  if (match.status === 'finished') {
    return { dayLabel: `MS • ${dayLabel}`, timeLabel: 'Bitti' };
  }

  const timeLabel = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  return { dayLabel, timeLabel };
}

function compactBestMarket(market: string): string {
  if (market.startsWith('MS 1')) return 'MS 1';
  if (market.startsWith('MS 2')) return 'MS 2';
  if (market.startsWith('Beraberlik')) return 'MS X';
  return market;
}

function TeamCrest({ logo, name }: { logo?: string; name: string }) {
  if (logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logo}
        alt={name}
        width={19}
        height={19}
        className="h-[19px] w-[19px] shrink-0 object-contain"
        loading="lazy"
      />
    );
  }
  return (
    <span className="flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-[2px] border border-[#D4CCBC] bg-[#E9E3D5] font-mono text-[9px] font-bold text-[#4A504A]">
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function FormDots({ form }: { form: string }) {
  const dots = parseFormDots(form);
  if (dots.length === 0) return null;
  return (
    <span className="inline-flex items-center gap-[3px] shrink-0" title="Son 5 maç formu">
      {dots.map((r, i) => (
        <span
          key={i}
          className={`h-[5px] w-[5px] rounded-full ${
            r === 'W'
              ? 'bg-[#0F4C3A]'
              : r === 'D'
              ? 'bg-[#B4690E]'
              : 'bg-[#C8321E]'
          }`}
        />
      ))}
    </span>
  );
}

export default function MatchRow({
  match,
  selectedSelection,
  onTogglePick,
  onOpenReport,
}: MatchRowProps) {
  const timeInfo = formatTimeCell(match);
  const oddCells = buildInlineOdds(match);
  const { bestPick } = match.analysis;
  const isLiveOrDone = match.status === 'live' || match.status === 'finished';

  const hasXg =
    match.sport === 'football' &&
    typeof match.analysis.expectedHomeGoals === 'number' &&
    typeof match.analysis.expectedAwayGoals === 'number';

  const confidenceStyle =
    bestPick.confidence === 'Banko'
      ? 'border-[#0F4C3A] bg-[#0F4C3A]/10 text-[#0F4C3A]'
      : bestPick.confidence === 'Güçlü'
      ? 'border-[#1D4ED8]/60 bg-[#1D4ED8]/8 text-[#1D4ED8]'
      : bestPick.confidence === 'Değerli'
      ? 'border-[#B4690E]/70 bg-[#B4690E]/10 text-[#B4690E]'
      : 'border-[#767C74] bg-[#E9E3D5]/70 text-[#4A504A]';

  const renderOddButton = (cell: InlineOddCell, compact = false) => {
    const isSelected = selectedSelection?.market === cell.market;
    return (
      <button
        key={cell.key}
        type="button"
        onClick={() =>
          onTogglePick(
            match,
            cell.market,
            cell.odds,
            cell.probability,
            cell.confidence
          )
        }
        title={`${cell.market} • Model: %${cell.probability}`}
        className={`relative flex flex-col items-center justify-center rounded-[2px] border transition-colors ${
          compact ? 'h-10 flex-1 px-1' : 'h-[36px] w-[45px]'
        } ${
          isSelected
            ? 'border-[#0F4C3A] bg-[#0F4C3A] text-[#FCFBF7] shadow-[1px_1px_0_#141614]'
            : 'border-[#D4CCBC] bg-[#FCFBF7] text-[#141614] hover:border-[#141614] hover:bg-[#E9E3D5]/70'
        }`}
      >
        {cell.isBestPick && (
          <span
            className={`pointer-events-none absolute right-[3px] top-[3px] h-[5px] w-[5px] rounded-full ${
              isSelected ? 'bg-[#FCFBF7]' : 'bg-[#0F4C3A]'
            }`}
            aria-label="Model Tercihi"
          />
        )}
        <span
          className={`text-[9px] font-semibold leading-none ${
            isSelected ? 'text-[#FCFBF7]/80' : 'text-[#767C74]'
          }`}
        >
          {cell.shortLabel}
        </span>
        <span className="mt-[3px] font-mono text-[12px] font-bold leading-none tabular-nums">
          {cell.odds.toFixed(2)}
        </span>
      </button>
    );
  };

  return (
    <div className="group bg-[#FCFBF7] transition-colors hover:bg-[#E9E3D5]/45">
      {/* Desktop Broadsheet Row (xl+) — compact grid that never clips at 1280px */}
      <div className="hidden xl:grid xl:grid-cols-[72px_minmax(145px,1fr)_66px_242px_102px_58px] items-center gap-1.5 px-3 py-2.5">
        {/* Date & Time / Live Status */}
        <div className="flex flex-col items-start justify-center pr-1">
          {match.status === 'live' ? (
            <>
              <div className="inline-flex items-center gap-1 rounded-[2px] bg-[#C8321E] px-1.5 py-[2px] font-mono text-[9px] font-bold uppercase tracking-wider text-[#FCFBF7]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FCFBF7] animate-live-dot" />
                CANLI
              </div>
              <span className="mt-1 font-mono text-[11px] font-bold text-[#C8321E] tabular-nums">
                {timeInfo.timeLabel}
              </span>
            </>
          ) : (
            <>
              <span
                className={`font-mono text-[10px] font-semibold leading-tight whitespace-nowrap ${
                  match.status === 'finished'
                    ? 'text-[#767C74]'
                    : timeInfo.dayLabel === 'Bugün'
                    ? 'text-[#0F4C3A]'
                    : 'text-[#4A504A]'
                }`}
              >
                {timeInfo.dayLabel}
              </span>
              <span
                className={`mt-0.5 font-mono text-[12px] font-bold leading-tight tabular-nums ${
                  match.status === 'finished' ? 'text-[#767C74]' : 'text-[#141614]'
                }`}
              >
                {timeInfo.timeLabel}
              </span>
            </>
          )}
        </div>

        {/* Matchup */}
        <div
          onClick={() => onOpenReport(match)}
          className="flex cursor-pointer flex-col gap-1.5 min-w-0"
        >
          {/* Home Team */}
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <TeamCrest logo={match.homeTeam.logo} name={match.homeTeam.name} />
              <span className="truncate text-[13px] font-semibold text-[#141614] group-hover:text-[#0F4C3A]">
                {match.homeTeam.name}
              </span>
              {match.homeTeam.standing && (
                <span className="shrink-0 rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] px-1 py-[0.5px] font-mono text-[9px] font-semibold text-[#4A504A] tabular-nums">
                  #{match.homeTeam.standing.rank}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <FormDots form={match.homeTeam.form} />
              {isLiveOrDone && (
                <span
                  className={`w-5 text-right font-mono text-[13px] font-bold tabular-nums ${
                    match.status === 'live' ? 'text-[#C8321E]' : 'text-[#141614]'
                  }`}
                >
                  {match.homeScore ?? 0}
                </span>
              )}
            </div>
          </div>

          {/* Away Team */}
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <TeamCrest logo={match.awayTeam.logo} name={match.awayTeam.name} />
              <span className="truncate text-[13px] font-medium text-[#4A504A] group-hover:text-[#141614]">
                {match.awayTeam.name}
              </span>
              {match.awayTeam.standing && (
                <span className="shrink-0 rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] px-1 py-[0.5px] font-mono text-[9px] font-semibold text-[#767C74] tabular-nums">
                  #{match.awayTeam.standing.rank}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <FormDots form={match.awayTeam.form} />
              {isLiveOrDone && (
                <span
                  className={`w-5 text-right font-mono text-[13px] font-bold tabular-nums ${
                    match.status === 'live' ? 'text-[#C8321E]' : 'text-[#4A504A]'
                  }`}
                >
                  {match.awayScore ?? 0}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Dixon-Coles Projection */}
        <div className="flex flex-col items-center justify-center border-x border-[#D4CCBC] px-1 text-center">
          <span className="font-mono text-[13px] font-bold text-[#141614] tabular-nums">
            {match.analysis.predictedScore}
          </span>
          <span className="mt-0.5 font-mono text-[9.5px] text-[#767C74] tabular-nums whitespace-nowrap">
            {hasXg
              ? `${match.analysis.expectedHomeGoals!.toFixed(1)}-${match.analysis.expectedAwayGoals!.toFixed(1)} xG`
              : match.odds.totalLine
              ? `T ${match.odds.totalLine}`
              : 'xG —'}
          </span>
        </div>

        {/* Inline Odds Cells */}
        <div className="flex items-center justify-end gap-1">
          {oddCells.map((cell) => renderOddButton(cell, false))}
        </div>

        {/* Model Edge Stamp */}
        <button
          type="button"
          onClick={() =>
            onTogglePick(
              match,
              bestPick.market,
              bestPick.odds,
              bestPick.probability,
              bestPick.confidence
            )
          }
          title={`${bestPick.market} — ${bestPick.reason}`}
          className={`flex flex-col items-start justify-center rounded-[2px] border px-1.5 py-1 text-left transition-colors hover:border-[#141614] ${confidenceStyle}`}
        >
          <div className="flex w-full items-center justify-between gap-1">
            <span className="truncate text-[10.5px] font-bold">
              {compactBestMarket(bestPick.market)}
            </span>
            <span className="font-mono text-[10.5px] font-bold tabular-nums">
              %{bestPick.probability}
            </span>
          </div>
          <div className="mt-0.5 flex w-full items-center justify-between font-mono text-[9.5px] opacity-85 tabular-nums">
            <span>{bestPick.odds.toFixed(2)}</span>
            <span>K{bestPick.kellyUnit}/10</span>
          </div>
        </button>

        {/* Report Action */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => onOpenReport(match)}
            className="inline-flex h-8 items-center gap-0.5 rounded-[2px] border border-[#141614] bg-[#FCFBF7] px-2 text-[11px] font-semibold text-[#141614] transition-colors hover:bg-[#141614] hover:text-[#FCFBF7]"
          >
            Rapor
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Compact Responsive Card (< xl) */}
      <div className="flex flex-col gap-2.5 p-3 xl:hidden">
        {/* Top Row: Clear Date + Time, Projection, Report */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {match.status === 'live' ? (
              <span className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#C8321E] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#FCFBF7] tabular-nums">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FCFBF7] animate-live-dot" />
                CANLI • {timeInfo.timeLabel}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#141614] tabular-nums">
                <span
                  className={
                    timeInfo.dayLabel === 'Bugün' ? 'text-[#0F4C3A]' : 'text-[#4A504A]'
                  }
                >
                  {timeInfo.dayLabel}
                </span>
                <span className="text-[#767C74]">•</span>
                <span>{timeInfo.timeLabel}</span>
              </span>
            )}
            <span className="rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#4A504A] tabular-nums">
              {match.analysis.predictedScore}
              {hasXg
                ? ` (${match.analysis.expectedHomeGoals!.toFixed(1)}-${match.analysis.expectedAwayGoals!.toFixed(1)} xG)`
                : ''}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenReport(match)}
            className="inline-flex items-center gap-0.5 rounded-[2px] border border-[#141614] bg-[#FCFBF7] px-2 py-1 text-[11px] font-semibold text-[#141614] hover:bg-[#141614] hover:text-[#FCFBF7]"
          >
            Rapor
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>

        {/* Teams */}
        <div
          onClick={() => onOpenReport(match)}
          className="flex cursor-pointer flex-col gap-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <TeamCrest logo={match.homeTeam.logo} name={match.homeTeam.name} />
              <span className="truncate text-[13.5px] font-semibold text-[#141614]">
                {match.homeTeam.name}
              </span>
              {match.homeTeam.standing && (
                <span className="rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] px-1 font-mono text-[10px] font-semibold text-[#4A504A] tabular-nums">
                  #{match.homeTeam.standing.rank}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <FormDots form={match.homeTeam.form} />
              {isLiveOrDone && (
                <span
                  className={`font-mono text-[13px] font-bold tabular-nums ${
                    match.status === 'live' ? 'text-[#C8321E]' : 'text-[#141614]'
                  }`}
                >
                  {match.homeScore ?? 0}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <TeamCrest logo={match.awayTeam.logo} name={match.awayTeam.name} />
              <span className="truncate text-[13.5px] font-medium text-[#4A504A]">
                {match.awayTeam.name}
              </span>
              {match.awayTeam.standing && (
                <span className="rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] px-1 font-mono text-[10px] font-semibold text-[#767C74] tabular-nums">
                  #{match.awayTeam.standing.rank}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <FormDots form={match.awayTeam.form} />
              {isLiveOrDone && (
                <span
                  className={`font-mono text-[13px] font-bold tabular-nums ${
                    match.status === 'live' ? 'text-[#C8321E]' : 'text-[#4A504A]'
                  }`}
                >
                  {match.awayScore ?? 0}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Row: Inline Odds + AI Edge */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex flex-1 items-center gap-1 min-w-[230px]">
            {oddCells.map((cell) => renderOddButton(cell, true))}
          </div>
          <button
            type="button"
            onClick={() =>
              onTogglePick(
                match,
                bestPick.market,
                bestPick.odds,
                bestPick.probability,
                bestPick.confidence
              )
            }
            className={`inline-flex h-10 items-center gap-1.5 rounded-[2px] border px-2.5 text-[11px] font-bold ${confidenceStyle}`}
          >
            <span>{compactBestMarket(bestPick.market)}</span>
            <span className="font-mono tabular-nums">%{bestPick.probability}</span>
            <span className="font-mono text-[10px] opacity-80 tabular-nums">
              K{bestPick.kellyUnit}/10
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
