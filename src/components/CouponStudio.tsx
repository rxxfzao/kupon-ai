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
  Loader2,
  Receipt,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { analyzeCoupon } from '@/lib/analysis';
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
  const [couponName, setCouponName] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [copied, setCopied] = useState(false);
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

  const handleCopyWhatsApp = async () => {
    if (!analysis.whatsappText) return;
    try {
      await navigator.clipboard.writeText(analysis.whatsappText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback silently
    }
  };

  const handleSave = () => {
    if (selections.length === 0) return;
    const cleanAuthor = authorName.trim() || 'Anonim';
    const cleanName =
      couponName.trim() ||
      `Kupon (${selections.length} Maç • ${analysis.totalOdds.toFixed(2)})`;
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
      ? 'bg-[#0F4C3A]'
      : analysis.riskScore < 70
      ? 'bg-[#B4690E]'
      : 'bg-[#C8321E]';

  const riskStampStyle =
    analysis.riskScore < 40
      ? 'border-[#0F4C3A] text-[#0F4C3A] bg-[#0F4C3A]/5'
      : analysis.riskScore < 70
      ? 'border-[#B4690E] text-[#B4690E] bg-[#B4690E]/8'
      : 'border-[#C8321E] text-[#C8321E] bg-[#C8321E]/8';

  const studioBody = (
    <div className="flex h-full flex-col bg-[#FFFDF5] text-[#141614]">
      {/* Stamped Paper Ticket Header */}
      <div className="border-b-2 border-dashed border-[#141614]/30 bg-[#F3EFE6]/60 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[#0F4C3A]" />
            <div>
              <div className="font-serif text-sm font-bold tracking-tight text-[#141614]">
                İDDAA KUPONU
              </div>
              <div className="font-mono text-[9.5px] uppercase tracking-widest text-[#767C74]">
                SAHA • SİSTEM & MONTE CARLO
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-[2px] border border-[#141614] bg-[#0F4C3A] px-1.5 font-mono text-[11px] font-bold text-[#FCFBF7] tabular-nums">
              {selections.length}
            </span>
            {selections.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex h-6 items-center gap-1 rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] px-2 text-[10.5px] font-semibold text-[#4A504A] transition-colors hover:border-[#C8321E] hover:text-[#C8321E]"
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
                className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-[#141614] bg-[#FCFBF7] text-[#141614] lg:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Ticket Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {selections.length === 0 ? (
          <div className="rounded-[2px] border border-dashed border-[#141614]/35 bg-[#F3EFE6]/50 px-4 py-10 text-center">
            <Receipt className="mx-auto h-6 w-6 text-[#767C74]" />
            <div className="mt-2 font-serif text-sm font-bold text-[#141614]">
              Kupon Kağıdı Boş
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#4A504A]">
              Bültendeki oran kutularına tıklayarak maç ekle veya üstteki hazır kurgulardan birini kupona aktar.
            </p>
          </div>
        ) : (
          <>
            {/* Selected Legs */}
            <div className="divide-y divide-dashed divide-[#141614]/20 rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7]">
              {selections.map((sel) => (
                <div
                  key={sel.matchId}
                  className="p-2.5 transition-colors hover:bg-[#E9E3D5]/35"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6] px-1 py-[0.5px] font-mono text-[9px] font-bold text-[#4A504A]">
                          {sel.countryCode}
                        </span>
                        <span className="truncate text-[10px] font-medium text-[#767C74]">
                          {sel.leagueName}
                          {sel.matchDate ? ` • ${formatLegDate(sel.matchDate)}` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenMatchById?.(sel.matchId)}
                        className="mt-0.5 block truncate text-left text-xs font-semibold text-[#141614] hover:text-[#0F4C3A] hover:underline"
                      >
                        {sel.matchName}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveSelection(sel.matchId)}
                      aria-label="Seçimi kaldır"
                      className="rounded-[2px] p-1 text-[#767C74] transition-colors hover:bg-[#E9E3D5] hover:text-[#C8321E]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate rounded-[2px] border border-[#0F4C3A] bg-[#0F4C3A]/10 px-1.5 py-0.5 text-[11px] font-bold text-[#0F4C3A]">
                        {sel.market}
                      </span>
                      {sel.isCustomOdd && (
                        <span className="shrink-0 rounded-[2px] border border-[#1D4ED8]/40 bg-[#1D4ED8]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#1D4ED8]">
                          Özel Oran
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                      <span className="text-[10px] text-[#767C74]">
                        %{sel.probability}
                      </span>
                      <span className="text-xs font-bold text-[#141614]">
                        {sel.odds.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Perforated Totals & Stake Slip */}
            <div className="rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#4A504A]">
                  MİSLİ (TL)
                </span>
                <div className="flex items-center gap-1">
                  {STAKE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onChangeStake(preset)}
                      className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums transition-colors ${
                        stake === preset
                          ? 'border-[#0F4C3A] bg-[#0F4C3A] text-[#FCFBF7]'
                          : 'border-[#D4CCBC] bg-[#F3EFE6] text-[#4A504A] hover:border-[#141614]'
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
                  className="h-9 w-full rounded-[2px] border border-[#141614]/40 bg-[#FFFDF5] pl-3 pr-10 font-mono text-sm font-bold text-[#141614] tabular-nums outline-none focus:border-[#0F4C3A]"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] font-semibold text-[#767C74]">
                  TL
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t-2 border-dashed border-[#141614]/25 pt-2.5">
                <div>
                  <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#767C74]">
                    TOPLAM ORAN
                  </div>
                  <div className="mt-0.5 font-mono text-base font-bold text-[#141614] tabular-nums">
                    {analysis.totalOdds.toFixed(2)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#767C74]">
                    TAHMİNİ KAZANÇ
                  </div>
                  <div className="mt-0.5 font-mono text-base font-bold text-[#0F4C3A] tabular-nums">
                    {analysis.potentialPayout.toLocaleString('tr-TR', {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 2,
                    })}{' '}
                    TL
                  </div>
                </div>
              </div>
            </div>

            {/* Monte Carlo 10.000 Simulation & Ink Stamp */}
            <div className="rounded-[2px] border border-[#D4CCBC] bg-[#F3EFE6]/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-[#0F4C3A]" />
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#141614]">
                    Monte Carlo
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[#767C74] tabular-nums">
                  {analysis.simulation.iterations.toLocaleString('tr-TR')} Simülasyon
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] p-2">
                  <div className="text-[10px] font-medium text-[#767C74]">
                    Tutma Olasılığı
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-[#141614] tabular-nums">
                    %{analysis.simulation.hitProbability.toFixed(1)}
                  </div>
                </div>
                <div className="rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] p-2">
                  <div className="text-[10px] font-medium text-[#767C74]">
                    Beklenen ROI
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                      analysis.simulation.expectedRoiPct >= 0
                        ? 'text-[#0F4C3A]'
                        : 'text-[#C8321E]'
                    }`}
                  >
                    {analysis.simulation.expectedRoiPct >= 0 ? '+' : ''}
                    {analysis.simulation.expectedRoiPct.toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* Risk Ink Stamp + Meter */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#4A504A]">
                    Risk Derecesi
                  </span>
                  <span
                    className={`border-2 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest tabular-nums ${riskStampStyle}`}
                  >
                    {analysis.riskLabel} • {analysis.riskScore}/100
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-[1px] bg-[#D4CCBC]">
                  <div
                    className={`h-full transition-all ${riskBarColor}`}
                    style={{ width: `${analysis.riskScore}%` }}
                  />
                </div>
              </div>

              {/* Weakest Link */}
              {analysis.weakestLink && (
                <div className="rounded-[2px] border border-[#B4690E]/50 bg-[#B4690E]/8 p-2.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#B4690E]">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    En Kırılgan Maç
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-[#141614]">
                      {analysis.weakestLink.matchName}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-bold text-[#B4690E] tabular-nums">
                      %{analysis.weakestLink.probability}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#4A504A]">
                    {analysis.weakestLink.market} ({analysis.weakestLink.odds.toFixed(2)}) —{' '}
                    {analysis.weakestLink.reason}
                  </div>
                </div>
              )}
            </div>

            {/* System Bet Protection Box (3+ matches) */}
            {analysis.simulation.systemBreakdown && (
              <div className="rounded-[2px] border border-[#0F4C3A]/45 bg-[#0F4C3A]/6 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#0F4C3A]" />
                    <span className="text-[11px] font-bold text-[#141614]">
                      {analysis.simulation.systemBreakdown.systemLabel} Koruma
                    </span>
                  </div>
                  <span className="font-mono text-[10.5px] font-bold text-[#0F4C3A] tabular-nums">
                    %{analysis.simulation.systemBreakdown.probAtLeastNMinus1.toFixed(1)} Şans
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div className="rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] p-2">
                    <div className="font-sans text-[10px] text-[#767C74]">
                      1 Maç Yatsa Min.
                    </div>
                    <div className="mt-0.5 font-bold text-[#141614]">
                      {analysis.simulation.systemBreakdown.minReturnIfOneMisses.toLocaleString(
                        'tr-TR',
                        { maximumFractionDigits: 0 }
                      )}{' '}
                      TL
                    </div>
                  </div>
                  <div className="rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] p-2">
                    <div className="font-sans text-[10px] text-[#767C74]">
                      {analysis.simulation.systemBreakdown.comboCount} Kolon ×{' '}
                      {analysis.simulation.systemBreakdown.stakePerCombo} TL
                    </div>
                    <div className="mt-0.5 font-bold text-[#0F4C3A]">
                      Max{' '}
                      {analysis.simulation.systemBreakdown.maxReturnIfAllHit.toLocaleString(
                        'tr-TR',
                        { maximumFractionDigits: 0 }
                      )}{' '}
                      TL
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* AI Kupon Denetimi */}
            <div className="rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#4A504A]">
                  AI Kupon Denetimi
                </span>
                <button
                  type="button"
                  onClick={handleRunAIAudit}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1 rounded-[2px] border border-[#141614] bg-[#F3EFE6] px-2.5 py-1 text-[11px] font-semibold text-[#141614] transition-colors hover:bg-[#141614] hover:text-[#FCFBF7] disabled:opacity-50"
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
                <div className="text-[11px] font-medium text-[#C8321E]">{aiError}</div>
              )}

              {aiAudit && (
                <div className="space-y-2 border-t border-dashed border-[#141614]/20 pt-2.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-[2px] border border-[#0F4C3A] bg-[#0F4C3A]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#0F4C3A]">
                      {aiAudit.verdictBadge}
                    </span>
                    <span className="font-mono text-[10px] text-[#767C74]">
                      {aiAudit.engine}
                    </span>
                  </div>
                  <p className="leading-relaxed text-[#141614]">{aiAudit.scenario}</p>
                  <div className="rounded-[2px] border-l-2 border-l-[#0F4C3A] bg-[#F3EFE6] p-2 text-[#4A504A]">
                    <span className="font-bold text-[#0F4C3A]">Öneri: </span>
                    {aiAudit.primaryPick}
                  </div>
                  <div className="rounded-[2px] border-l-2 border-l-[#C8321E] bg-[#F3EFE6] p-2 text-[#4A504A]">
                    <span className="font-bold text-[#C8321E]">Risk: </span>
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
                className="h-8 rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] px-2.5 text-xs text-[#141614] placeholder-[#767C74] outline-none focus:border-[#0F4C3A]"
              />
              <input
                type="text"
                placeholder="Hazırlayan"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="h-8 rounded-[2px] border border-[#D4CCBC] bg-[#FCFBF7] px-2.5 text-xs text-[#141614] placeholder-[#767C74] outline-none focus:border-[#0F4C3A]"
              />
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border-[1.5px] border-[#141614] bg-[#FCFBF7] px-3 text-xs font-semibold text-[#141614] transition-colors hover:bg-[#E9E3D5]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#0F4C3A]" />
                    <span className="text-[#0F4C3A]">Kopyalandı</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#4A504A]" />
                    WhatsApp
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSave}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border-[1.5px] border-[#141614] bg-[#0F4C3A] px-3 text-xs font-bold text-[#FCFBF7] shadow-[2px_2px_0_#141614] transition-transform hover:-translate-y-[1px] active:translate-y-0"
              >
                {savedNotice ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Kaydedildi
                  </>
                ) : (
                  <>
                    <Bookmark className="h-3.5 w-3.5" />
                    Kuponu Kaydet
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Paper Ticket Sidebar */}
      <aside className="hidden lg:block lg:w-[360px] shrink-0 sticky top-[20px]">
        <div className="max-h-[calc(100vh-40px)] overflow-hidden rounded-[2px] border-[1.5px] border-[#141614] bg-[#FFFDF5] shadow-[2px_2px_0_#141614]">
          {studioBody}
        </div>
      </aside>

      {/* Mobile Floating Ticket Bar */}
      <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-24px)] max-w-md -translate-x-1/2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex w-full items-center justify-between rounded-[2px] border-[1.5px] border-[#141614] bg-[#FFFDF5] px-4 py-3 shadow-[3px_3px_0_#141614]"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#0F4C3A] font-mono text-xs font-bold text-[#FCFBF7] tabular-nums">
              {selections.length}
            </span>
            <div className="text-left">
              <div className="font-serif text-xs font-bold text-[#141614]">
                İDDAA KUPONU
              </div>
              <div className="font-mono text-[11px] text-[#4A504A] tabular-nums">
                {selections.length > 0
                  ? `${analysis.totalOdds.toFixed(2)} Oran • ${analysis.potentialPayout.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} TL`
                  : 'Henüz maç eklenmedi'}
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#141614] bg-[#F3EFE6] px-2.5 py-1 text-xs font-semibold text-[#141614]">
            Aç
            <ChevronUp className="h-3.5 w-3.5 text-[#0F4C3A]" />
          </span>
        </button>
      </div>

      {/* Mobile Full-Height Paper Slip Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-[#141614]/60 backdrop-blur-[2px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="h-[88vh] w-full overflow-hidden rounded-t-[4px] border-t-2 border-[#141614] bg-[#FFFDF5]">
            {studioBody}
          </div>
        </div>
      )}
    </>
  );
}
