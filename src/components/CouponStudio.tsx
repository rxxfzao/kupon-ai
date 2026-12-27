'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bookmark,
  Check,
  ChevronUp,
  Copy,
  Cpu,
  Download,
  Link2,
  Loader2,
  Receipt,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { analyzeCoupon } from '@/lib/analysis';
import { downloadCouponPng } from '@/lib/couponImage';
import { encodeCouponToUrl } from '@/lib/couponShare';
import { CouponSelection, StructuredAIComment } from '@/lib/types';

export interface CouponStudioProps {
  selections: CouponSelection[];
  stake: number;
  apiKey: string;
  onChangeStake: (stake: number) => void;
  onRemoveSelection: (matchId: string) => void;
  onClearAll: () => void;
  onSaveCoupon: (name: string, author: string) => void;
  onOpenMatchById?: (matchId: string) => void;
}

const STAKE_PRESETS = [50, 100, 250, 500];
const AUTHOR_STORAGE_KEY = 'kuponpro_author_name';

function formatLegDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startTarget - startToday) / 86_400_000);
  const time = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  if (diff === 0) return `Bugün ${time}`;
  if (diff === 1) return `Yarın ${time}`;
  const day = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
  return `${day} ${time}`;
}

export default function CouponStudio({
  selections,
  stake,
  apiKey,
  onChangeStake,
  onRemoveSelection,
  onClearAll,
  onSaveCoupon,
  onOpenMatchById,
}: CouponStudioProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [systemEnabled, setSystemEnabled] = useState(false);
  const [couponName, setCouponName] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [aiAuditState, setAiAuditState] = useState<{
    signature: string;
    data: StructuredAIComment;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiErrorState, setAiErrorState] = useState<{
    signature: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(AUTHOR_STORAGE_KEY);
        if (stored) setAuthorName(stored);
      } catch {
        // ignore storage error
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const selectionSignature = useMemo(
    () => selections.map((s) => `${s.matchId}:${s.market}:${s.odds}`).join('|'),
    [selections]
  );

  const aiAudit =
    aiAuditState?.signature === selectionSignature ? aiAuditState.data : null;
  const aiError =
    aiErrorState?.signature === selectionSignature ? aiErrorState.message : null;

  const analysis = useMemo(
    () => analyzeCoupon(selections, stake),
    [selections, stake]
  );

  const sysBreakdown = analysis.simulation.systemBreakdown;
  const isSystemActive = systemEnabled && Boolean(sysBreakdown);

  const handleCopyWhatsApp = async () => {
    if (!analysis.whatsappText) return;
    let textToCopy = analysis.whatsappText;
    if (isSystemActive && sysBreakdown) {
      textToCopy += `\n[MOD: ${sysBreakdown.systemLabel.toUpperCase()} AKTİF | ${sysBreakdown.comboCount} Kolon × ${sysBreakdown.stakePerCombo} TL | 1 Maç Yatsa Min: ${sysBreakdown.minReturnIfOneMisses.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} TL | Max: ${sysBreakdown.maxReturnIfAllHit.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} TL]`;
    }
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback silently
    }
  };

  const handleCopyShareLink = async () => {
    if (selections.length === 0) return;
    const url = encodeCouponToUrl(
      selections,
      stake,
      isSystemActive,
      authorName,
      couponName
    );
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2200);
    } catch {
      // fallback silently
    }
  };

  const handleDownloadPng = () => {
    if (selections.length === 0) return;
    downloadCouponPng({
      selections,
      stake,
      totalOdds: analysis.totalOdds,
      potentialPayout: analysis.potentialPayout,
      riskLabel: analysis.riskLabel,
      riskScore: analysis.riskScore,
      hitProbability: analysis.simulation.hitProbability,
      systemLabel: isSystemActive && sysBreakdown ? sysBreakdown.systemLabel : undefined,
      systemMinReturn:
        isSystemActive && sysBreakdown ? sysBreakdown.minReturnIfOneMisses : undefined,
      systemMaxReturn:
        isSystemActive && sysBreakdown ? sysBreakdown.maxReturnIfAllHit : undefined,
      author: authorName.trim() || undefined,
      couponName: couponName.trim() || undefined,
    });
  };

  const handleSave = () => {
    if (selections.length === 0) return;
    const cleanAuthor = authorName.trim() || 'Anonim';
    const sysTag =
      isSystemActive && sysBreakdown ? ` • ${sysBreakdown.systemLabel}` : '';
    const cleanName =
      couponName.trim() ||
      `Kupon (${selections.length} Maç • ${analysis.totalOdds.toFixed(2)}${sysTag})`;
    try {
      window.localStorage.setItem(AUTHOR_STORAGE_KEY, cleanAuthor);
    } catch {
      // ignore
    }
    onSaveCoupon(cleanName, cleanAuthor);
    setCouponName('');
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleRunAIAudit = async () => {
    if (selections.length === 0) return;
    const currentSig = selectionSignature;
    setAiLoading(true);
    setAiErrorState(null);
    try {
      const res = await fetch('/api/ai-comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'coupon',
          selections,
          stake,
          apiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiErrorState({
          signature: currentSig,
          message: data?.error ?? 'Kupon denetimi oluşturulamadı.',
        });
        return;
      }
      setAiAuditState({
        signature: currentSig,
        data: data as StructuredAIComment,
      });
    } catch {
      setAiErrorState({
        signature: currentSig,
        message: 'Bağlantı hatası nedeniyle denetim alınamadı.',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const riskBarColor =
    analysis.riskScore < 40
      ? 'bg-[#22C55E]'
      : analysis.riskScore < 70
      ? 'bg-[#F59E0B]'
      : 'bg-[#EF4444]';

  const riskBadgeStyle =
    analysis.riskScore < 40
      ? 'border-[#22C55E]/40 text-[#22C55E] bg-[#22C55E]/10'
      : analysis.riskScore < 70
      ? 'border-[#F59E0B]/40 text-[#F59E0B] bg-[#F59E0B]/10'
      : 'border-[#EF4444]/40 text-[#EF4444] bg-[#EF4444]/10';

  const studioBody = (
    <div className="flex min-h-0 flex-1 flex-col bg-[#121620] text-[#F4F6FA]">
      {/* Terminal Studio Header */}
      <div className="shrink-0 border-b border-[#232A3A] bg-[#181D29] px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[#22C55E]" />
            <div>
              <div className="text-sm font-bold tracking-tight text-[#F4F6FA]">
                Kupon Stüdyosu
              </div>
              <div className="font-mono text-[9.5px] uppercase tracking-wider text-[#5A6376]">
                KUPON PRO • SİSTEM &amp; MONTE CARLO
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded bg-[#22C55E] px-1.5 font-mono text-[11px] font-bold text-[#08090C] tabular-nums">
              {selections.length}
            </span>
            {selections.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex h-6 items-center gap-1 rounded border border-[#1F2430] bg-[#08090C] px-2 text-[10.5px] font-semibold text-[#8E97A8] transition-colors hover:border-[#EF4444]/50 hover:text-[#EF4444]"
              >
                <Trash2 className="h-3 w-3" />
                Temizle
              </button>
            )}
            {mobileOpen && (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Kuponu kapat"
                className="flex h-7 w-7 items-center justify-center rounded border border-[#1F2430] bg-[#08090C] text-[#8E97A8] hover:text-[#F4F6FA] lg:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3.5 overscroll-contain">
        {selections.length === 0 ? (
          <div className="rounded-md border border-[#1F2430] bg-[#08090C] px-4 py-10 text-center">
            <Receipt className="mx-auto h-6 w-6 text-[#5A6376]" />
            <div className="mt-2 text-sm font-bold text-[#F4F6FA]">
              Kupon Boş
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#8E97A8]">
              Bültendeki oran kutularına tıklayarak maç ekle veya üstteki hazır kurgulardan birini kupona aktar.
            </p>
          </div>
        ) : (
          <>
            {/* Selected Legs */}
            <div className="divide-y divide-[#1F2430] rounded-md border border-[#1F2430] bg-[#08090C]">
              {selections.map((sel) => (
                <div
                  key={sel.matchId}
                  className="p-2.5 transition-colors hover:bg-[#161922]/60"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded border border-[#1F2430] bg-[#101217] px-1 py-[0.5px] font-mono text-[9px] font-bold text-[#8E97A8]">
                          {sel.countryCode}
                        </span>
                        <span className="truncate text-[10px] font-medium text-[#5A6376]">
                          {sel.leagueName}
                          {sel.matchDate ? ` • ${formatLegDate(sel.matchDate)}` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenMatchById?.(sel.matchId)}
                        className="mt-0.5 block truncate text-left text-xs font-semibold text-[#F4F6FA] hover:text-[#22C55E] transition-colors"
                      >
                        {sel.matchName}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveSelection(sel.matchId)}
                      aria-label="Seçimi kaldır"
                      className="rounded p-1 text-[#5A6376] transition-colors hover:bg-[#161922] hover:text-[#EF4444]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate rounded border border-[#22C55E]/35 bg-[#22C55E]/10 px-1.5 py-0.5 text-[11px] font-bold text-[#22C55E]">
                        {sel.market}
                      </span>
                      {sel.isCustomOdd && (
                        <span className="shrink-0 rounded border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#38BDF8]">
                          Özel Oran
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                      <span className="text-[10px] text-[#5A6376]">
                        %{sel.probability}
                      </span>
                      <span className="text-xs font-bold text-[#F4F6FA]">
                        {sel.odds.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals, System Mode Toggle & Stake Box */}
            <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3 space-y-2.5">
              {/* Normal vs Sistem Toggle (3+ matches) */}
              {sysBreakdown && (
                <div className="grid grid-cols-2 rounded border border-[#1F2430] bg-[#101217] p-0.5">
                  <button
                    type="button"
                    onClick={() => setSystemEnabled(false)}
                    className={`rounded py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      !isSystemActive
                        ? 'bg-[#1F2430] text-[#F4F6FA]'
                        : 'text-[#8E97A8] hover:text-[#F4F6FA]'
                    }`}
                  >
                    Normal Kombine
                  </button>
                  <button
                    type="button"
                    onClick={() => setSystemEnabled(true)}
                    className={`rounded py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      isSystemActive
                        ? 'bg-[#22C55E] text-[#08090C]'
                        : 'text-[#8E97A8] hover:text-[#F4F6FA]'
                    }`}
                  >
                    {sysBreakdown.systemLabel}
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#8E97A8]">
                  MİSLİ (TL)
                </span>
                <div className="flex items-center gap-1">
                  {STAKE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onChangeStake(preset)}
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums transition-colors ${
                        stake === preset
                          ? 'border-[#22C55E] bg-[#22C55E] text-[#08090C]'
                          : 'border-[#1F2430] bg-[#101217] text-[#8E97A8] hover:border-[#2E3647] hover:text-[#F4F6FA]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <input
                  type="number"
                  min={10}
                  step={10}
                  value={stake || ''}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    onChangeStake(Number.isFinite(v) && v > 0 ? v : 0);
                  }}
                  className="h-9 w-full rounded border border-[#1F2430] bg-[#101217] pl-3 pr-10 font-mono text-sm font-bold text-[#F4F6FA] tabular-nums outline-none focus:border-[#22C55E]"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] font-semibold text-[#5A6376]">
                  TL
                </span>
              </div>

              {isSystemActive && sysBreakdown ? (
                <div className="space-y-2 border-t border-[#1F2430] pt-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-[#8E97A8]">
                      {sysBreakdown.comboCount} Kolon × {sysBreakdown.stakePerCombo} TL
                    </span>
                    <span className="font-mono font-bold text-[#22C55E] tabular-nums">
                      %{sysBreakdown.probAtLeastNMinus1.toFixed(1)} Şans
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#5A6376]">
                        1 MAÇ YATSA MİN.
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-bold text-[#F4F6FA] tabular-nums">
                        {sysBreakdown.minReturnIfOneMisses.toLocaleString('tr-TR', {
                          maximumFractionDigits: 0,
                        })}{' '}
                        TL
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#5A6376]">
                        HEPSİ TUTARSA MAX.
                      </div>
                      <div className="mt-0.5 font-mono text-base font-bold text-[#22C55E] tabular-nums">
                        {sysBreakdown.maxReturnIfAllHit.toLocaleString('tr-TR', {
                          maximumFractionDigits: 0,
                        })}{' '}
                        TL
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 border-t border-[#1F2430] pt-2.5">
                  <div>
                    <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#5A6376]">
                      TOPLAM ORAN
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold text-[#F4F6FA] tabular-nums">
                      {analysis.totalOdds.toFixed(2)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#5A6376]">
                      TAHMİNİ KAZANÇ
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold text-[#22C55E] tabular-nums">
                      {analysis.potentialPayout.toLocaleString('tr-TR', {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 2,
                      })}{' '}
                      TL
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Monte Carlo 10.000 Simulation */}
            <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-[#22C55E]" />
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#F4F6FA]">
                    Monte Carlo
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[#5A6376] tabular-nums">
                  {analysis.simulation.iterations.toLocaleString('tr-TR')} Simülasyon
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded border border-[#1F2430] bg-[#101217] p-2">
                  <div className="text-[10px] font-medium text-[#5A6376]">
                    Tutma Olasılığı
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-[#F4F6FA] tabular-nums">
                    {analysis.simulation.hitProbability >= 1
                      ? `%${analysis.simulation.hitProbability.toFixed(1)}`
                      : `%${analysis.simulation.hitProbability.toFixed(2)}`}
                  </div>
                  {analysis.simulation.hitProbability > 0 &&
                    analysis.simulation.hitProbability < 2 && (
                      <div className="font-mono text-[9.5px] text-[#8E97A8] tabular-nums">
                        ~{Math.round(100 / analysis.simulation.hitProbability).toLocaleString('tr-TR')}&apos;de 1
                      </div>
                    )}
                </div>
                <div className="rounded border border-[#1F2430] bg-[#101217] p-2">
                  <div className="text-[10px] font-medium text-[#5A6376]">
                    Beklenen ROI
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                      analysis.simulation.expectedRoiPct >= 0
                        ? 'text-[#22C55E]'
                        : 'text-[#EF4444]'
                    }`}
                  >
                    {analysis.simulation.expectedRoiPct >= 0 ? '+' : ''}
                    {analysis.simulation.expectedRoiPct.toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* Risk Meter */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#8E97A8]">
                    Risk Derecesi
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider tabular-nums ${riskBadgeStyle}`}
                  >
                    {analysis.riskLabel} • {analysis.riskScore}/100
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1F2430]">
                  <div
                    className={`h-full transition-all ${riskBarColor}`}
                    style={{ width: `${analysis.riskScore}%` }}
                  />
                </div>
              </div>

              {/* Weakest Link */}
              {analysis.weakestLink && (
                <div className="rounded border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-2.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#F59E0B]">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    En Kırılgan Maç
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-[#F4F6FA]">
                      {analysis.weakestLink.matchName}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-bold text-[#F59E0B] tabular-nums">
                      %{analysis.weakestLink.probability}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8E97A8]">
                    {analysis.weakestLink.market} ({analysis.weakestLink.odds.toFixed(2)}) —{' '}
                    {analysis.weakestLink.reason}
                  </div>
                </div>
              )}
            </div>

            {/* System Bet Protection Box (3+ matches — toggleable) */}
            {sysBreakdown && (
              <div
                className={`rounded-md border p-3 transition-colors ${
                  isSystemActive
                    ? 'border-[#22C55E]/40 bg-[#22C55E]/8'
                    : 'border-[#1F2430] bg-[#08090C]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck
                      className={`h-3.5 w-3.5 ${
                        isSystemActive ? 'text-[#22C55E]' : 'text-[#5A6376]'
                      }`}
                    />
                    <span className="text-[11px] font-bold text-[#F4F6FA]">
                      {sysBreakdown.systemLabel} Koruma
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSystemEnabled((v) => !v)}
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold transition-colors cursor-pointer ${
                      isSystemActive
                        ? 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#22C55E] hover:bg-[#22C55E]/25'
                        : 'border-[#2E3647] bg-[#161922] text-[#8E97A8] hover:text-[#F4F6FA]'
                    }`}
                  >
                    {isSystemActive ? 'AÇIK • Kapat' : 'KAPALI • Aç'}
                  </button>
                </div>
                {isSystemActive ? (
                  <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                    <div className="rounded border border-[#1F2430] bg-[#08090C] p-2">
                      <div className="font-sans text-[10px] text-[#5A6376]">
                        1 Maç Yatsa Min.
                      </div>
                      <div className="mt-0.5 font-bold text-[#F4F6FA]">
                        {sysBreakdown.minReturnIfOneMisses.toLocaleString('tr-TR', {
                          maximumFractionDigits: 0,
                        })}{' '}
                        TL
                      </div>
                    </div>
                    <div className="rounded border border-[#1F2430] bg-[#08090C] p-2">
                      <div className="font-sans text-[10px] text-[#5A6376]">
                        {sysBreakdown.comboCount} Kolon × {sysBreakdown.stakePerCombo} TL
                      </div>
                      <div className="mt-0.5 font-bold text-[#22C55E]">
                        Max{' '}
                        {sysBreakdown.maxReturnIfAllHit.toLocaleString('tr-TR', {
                          maximumFractionDigits: 0,
                        })}{' '}
                        TL
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1.5 text-[11px] text-[#5A6376]">
                    Normal kombine modunda (tüm maçlar tutmalı). 1 maç yatma koruması için{' '}
                    <span className="font-mono text-[#8E97A8]">
                      %{sysBreakdown.probAtLeastNMinus1.toFixed(1)}
                    </span>{' '}
                    şansla sistemi açabilirsin.
                  </p>
                )}
              </div>
            )}

            {/* AI Kupon Denetimi */}
            <div className="rounded-md border border-[#1F2430] bg-[#08090C] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#8E97A8]">
                  AI Kupon Denetimi
                </span>
                <button
                  type="button"
                  onClick={handleRunAIAudit}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1 rounded border border-[#2E3647] bg-[#161922] px-2.5 py-1 text-[11px] font-semibold text-[#F4F6FA] transition-colors hover:border-[#22C55E]/60 hover:text-[#22C55E] disabled:opacity-50"
                >
                  {aiLoading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Cpu className="h-3 w-3" />
                  )}
                  {aiLoading ? 'Denetleniyor...' : 'Denetle'}
                </button>
              </div>

              {aiError && (
                <div className="text-[11px] font-medium text-[#EF4444]">{aiError}</div>
              )}

              {aiAudit && (
                <div className="space-y-2 border-t border-[#1F2430] pt-2.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded border border-[#22C55E]/40 bg-[#22C55E]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#22C55E]">
                      {aiAudit.verdictBadge}
                    </span>
                    <span className="font-mono text-[10px] text-[#5A6376]">
                      {aiAudit.engine}
                    </span>
                  </div>
                  <p className="leading-relaxed text-[#F4F6FA]">{aiAudit.scenario}</p>
                  <div className="rounded border-l-2 border-l-[#22C55E] bg-[#101217] p-2 text-[#8E97A8]">
                    <span className="font-bold text-[#22C55E]">Öneri: </span>
                    {aiAudit.primaryPick}
                  </div>
                  <div className="rounded border-l-2 border-l-[#EF4444] bg-[#101217] p-2 text-[#8E97A8]">
                    <span className="font-bold text-[#EF4444]">Risk: </span>
                    {aiAudit.trapWarning}
                  </div>
                </div>
              )}
            </div>

            {/* Save Inputs */}
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Kupon adı"
                value={couponName}
                onChange={(e) => setCouponName(e.target.value)}
                className="h-8 rounded border border-[#1F2430] bg-[#08090C] px-2.5 text-xs text-[#F4F6FA] placeholder-[#5A6376] outline-none focus:border-[#22C55E]"
              />
              <input
                type="text"
                placeholder="Hazırlayan"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="h-8 rounded border border-[#1F2430] bg-[#08090C] px-2.5 text-xs text-[#F4F6FA] placeholder-[#5A6376] outline-none focus:border-[#22C55E]"
              />
            </div>

            {/* Share & Export Strip (WhatsApp / Link / PNG) */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="inline-flex h-8 items-center justify-center gap-1 rounded border border-[#1F2430] bg-[#08090C] px-2 text-[11px] font-semibold text-[#F4F6FA] transition-colors hover:border-[#2E3647] hover:bg-[#161922] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-[#22C55E]" />
                    <span className="text-[#22C55E]">Tamam</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 text-[#8E97A8]" />
                    <span>WhatsApp</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex h-8 items-center justify-center gap-1 rounded border border-[#1F2430] bg-[#08090C] px-2 text-[11px] font-semibold text-[#F4F6FA] transition-colors hover:border-[#38BDF8]/50 hover:text-[#38BDF8] cursor-pointer"
              >
                {linkCopied ? (
                  <>
                    <Check className="h-3 w-3 text-[#22C55E]" />
                    <span className="text-[#22C55E]">Kopya</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3 w-3 text-[#8E97A8]" />
                    <span>Link At</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex h-8 items-center justify-center gap-1 rounded border border-[#1F2430] bg-[#08090C] px-2 text-[11px] font-semibold text-[#F4F6FA] transition-colors hover:border-[#22C55E]/50 hover:text-[#22C55E] cursor-pointer"
              >
                <Download className="h-3 w-3 text-[#8E97A8]" />
                <span>PNG İndir</span>
              </button>
            </div>

            {/* Primary Save Button */}
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded bg-[#22C55E] px-3 text-xs font-bold text-[#08090C] transition-colors hover:bg-[#22C55E]/90 cursor-pointer"
            >
              {savedNotice ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Kupon Kaydedildi
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5" />
                  Kuponu Kaydet
                </>
              )}
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block lg:w-[360px] shrink-0 sticky top-[104px]">
        <div className="flex max-h-[calc(100vh-120px)] flex-col overflow-hidden rounded-lg border border-[#232A3A] bg-[#121620]">
          {studioBody}
        </div>
      </aside>

      {/* Mobile Floating Bar */}
      <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-24px)] max-w-md -translate-x-1/2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex w-full items-center justify-between rounded-lg border border-[#2E3647] bg-[#101217]/95 px-4 py-3 backdrop-blur-md shadow-lg shadow-black/50"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-[#22C55E] font-mono text-xs font-bold text-[#08090C] tabular-nums">
              {selections.length}
            </span>
            <div className="text-left">
              <div className="text-xs font-bold text-[#F4F6FA]">
                Kupon Stüdyosu
              </div>
              <div className="font-mono text-[11px] text-[#8E97A8] tabular-nums">
                {selections.length > 0
                  ? `${analysis.totalOdds.toFixed(2)} Oran • ${analysis.potentialPayout.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} TL`
                  : 'Henüz maç eklenmedi'}
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded border border-[#1F2430] bg-[#161922] px-2.5 py-1 text-xs font-semibold text-[#F4F6FA]">
            Aç
            <ChevronUp className="h-3.5 w-3.5 text-[#22C55E]" />
          </span>
        </button>
      </div>

      {/* Mobile Full-Height Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/75 backdrop-blur-sm lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="flex h-[88vh] w-full flex-col overflow-hidden rounded-t-xl border-t border-[#2E3647] bg-[#121620]">
            {studioBody}
          </div>
        </div>
      )}
    </>
  );
}
