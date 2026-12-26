'use client';

import React, { useMemo, useState } from 'react';
import {
  Trash2,
  Share2,
  Check,
  Sparkles,
  AlertTriangle,
  Save,
  X,
  Receipt,
  Loader2,
} from 'lucide-react';
import { analyzeCoupon } from '@/lib/analysis';
import { CouponSelection } from '@/lib/types';

interface CouponDrawerProps {
  selections: CouponSelection[];
  stake: number;
  onStakeChange: (val: number) => void;
  onRemove: (matchId: string) => void;
  onClear: () => void;
  onSaveCoupon: (name: string, totalOdds: number) => void;
  geminiKey: string;
}

export default function CouponDrawer({
  selections,
  stake,
  onStakeChange,
  onRemove,
  onClear,
  onSaveCoupon,
  geminiKey,
}: CouponDrawerProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [aiReview, setAiReview] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const analysis = useMemo(
    () => analyzeCoupon(selections, stake),
    [selections, stake]
  );

  const handleCopyWhatsApp = async () => {
    if (!analysis.whatsappText) return;
    try {
      await navigator.clipboard.writeText(analysis.whatsappText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = analysis.whatsappText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleSave = () => {
    if (selections.length === 0) return;
    const label = `${analysis.riskLabel} (${selections.length} Maç)`;
    onSaveCoupon(label, analysis.totalOdds);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  const handleAiReview = async () => {
    if (selections.length === 0) return;
    setLoadingAi(true);
    try {
      const res = await fetch('/api/ai-comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'coupon',
          selections,
          stake,
          apiKey: geminiKey || undefined,
        }),
      });
      const data = await res.json();
      setAiReview(data.comment || 'Yorum alınamadı.');
    } catch {
      setAiReview('Bağlantı hatası oluştu.');
    } finally {
      setLoadingAi(false);
    }
  };

  const riskColor =
    analysis.riskScore < 38
      ? 'bg-emerald-500 text-emerald-300'
      : analysis.riskScore < 62
      ? 'bg-sky-500 text-sky-300'
      : analysis.riskScore < 80
      ? 'bg-amber-500 text-amber-300'
      : 'bg-rose-500 text-rose-300';

  const content = (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Receipt className="h-5 w-5 text-emerald-400" />
          <h2 className="font-bold text-base text-white">
            Kuponum ({selections.length})
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {selections.length > 0 && (
            <button
              onClick={() => {
                onClear();
                setAiReview(null);
              }}
              className="text-xs text-slate-400 hover:text-rose-400 transition cursor-pointer"
            >
              Temizle
            </button>
          )}
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-800"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto py-3 space-y-3">
        {selections.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
            <Receipt className="mx-auto mb-2 h-8 w-8 text-slate-600" />
            <p className="font-medium text-slate-300">Kuponun henüz boş</p>
            <p className="mt-1 text-xs text-slate-500">
              Maç kartlarındaki oranlara veya AI önerilerine tıklayarak kuponunu oluştur.
            </p>
          </div>
        ) : (
          <>
            {/* Selected Matches */}
            <div className="space-y-2">
              {selections.map((s) => (
                <div
                  key={s.matchId}
                  className="flex items-start justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-400 truncate">
                      {s.leagueFlag} {s.leagueName}
                    </div>
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {s.matchName}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs">
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-semibold text-emerald-300">
                        {s.market}
                      </span>
                      <span className="font-bold text-white">
                        {s.odds.toFixed(2)}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        (AI %{s.probability})
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => onRemove(s.matchId)}
                    className="rounded-lg p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 transition cursor-pointer"
                    aria-label="Sil"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Stake Controls */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Misli (TL)</span>
                <div className="flex gap-1">
                  {[50, 100, 250, 500].map((v) => (
                    <button
                      key={v}
                      onClick={() => onStakeChange(v)}
                      className={`rounded px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                        stake === v
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                min={10}
                step={10}
                value={stake}
                onChange={(e) =>
                  onStakeChange(Math.max(10, parseInt(e.target.value || '10', 10)))
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm font-bold text-white outline-none focus:border-emerald-500"
              />
              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-400">Toplam Oran</span>
                <span className="text-base font-extrabold text-emerald-400">
                  {analysis.totalOdds.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Tahmini Kazanç</span>
                <span className="text-base font-extrabold text-white">
                  {analysis.potentialPayout.toLocaleString('tr-TR')} TL
                </span>
              </div>
            </div>

            {/* AI Risk Meter */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">
                  AI Risk Skoru
                </span>
                <span
                  className={`font-bold ${riskColor.split(' ')[1]}`}
                >
                  {analysis.riskLabel} ({analysis.riskScore}/100)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  style={{ width: `${analysis.riskScore}%` }}
                  className={`h-full transition-all ${riskColor.split(' ')[0]}`}
                />
              </div>
              <p className="text-slate-300 leading-relaxed">
                {analysis.verdict}
              </p>

              {analysis.weakestLink && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 p-2 text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                  <div>
                    <span className="font-semibold block">
                      En Riskli Maç: {analysis.weakestLink.matchName} (
                      {analysis.weakestLink.market})
                    </span>
                    <span className="text-[11px] text-amber-200/80">
                      {analysis.weakestLink.reason}
                    </span>
                  </div>
                </div>
              )}

              <button
                onClick={handleAiReview}
                disabled={loadingAi}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 py-2 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/25 transition cursor-pointer"
              >
                {loadingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                AI Kupon Yorumu Al
              </button>

              {aiReview && (
                <div className="rounded-lg border border-indigo-500/30 bg-indigo-950/40 p-2.5 text-slate-200 whitespace-pre-line leading-relaxed">
                  {aiReview}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Footer Actions */}
      {selections.length > 0 && (
        <div className="grid grid-cols-2 gap-2 border-t border-slate-800 pt-3">
          <button
            onClick={handleCopyWhatsApp}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 px-3 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" /> Kopyalandı!
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" /> WhatsApp&apos;a At
              </>
            )}
          </button>

          <button
            onClick={handleSave}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 py-2.5 px-3 text-xs font-bold text-white hover:bg-slate-700 transition cursor-pointer"
          >
            {savedToast ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" /> Kaydedildi
              </>
            ) : (
              <>
                <Save className="h-4 w-4" /> Kuponu Kaydet
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block lg:w-[370px] shrink-0">
        <div className="sticky top-20 rounded-2xl border border-slate-800 bg-[#111827]/95 p-4 shadow-xl max-h-[calc(100vh-6rem)] flex flex-col">
          {content}
        </div>
      </aside>

      {/* Mobile Floating Bottom Bar */}
      <div className="fixed bottom-4 left-4 right-4 z-40 lg:hidden">
        <button
          onClick={() => setMobileOpen(true)}
          className="flex w-full items-center justify-between rounded-2xl border border-emerald-500/40 bg-[#0f172a]/95 px-4 py-3.5 shadow-2xl shadow-emerald-950/60 backdrop-blur-md"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-xs font-extrabold text-slate-950">
              {selections.length}
            </span>
            <div className="text-left">
              <div className="text-sm font-bold text-white">Kuponum</div>
              <div className="text-[11px] text-slate-400">
                {selections.length > 0
                  ? `${analysis.riskLabel} • Kazanç: ${analysis.potentialPayout.toLocaleString('tr-TR')} TL`
                  : 'Maç eklemek için oranlara dokun'}
              </div>
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs text-slate-400 block">Oran</span>
            <span className="text-base font-extrabold text-emerald-400">
              {analysis.totalOdds.toFixed(2)}
            </span>
          </div>
        </button>
      </div>

      {/* Mobile Full Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm lg:hidden">
          <div className="h-[88vh] w-full rounded-t-3xl border-t border-slate-700 bg-[#111827] p-4 shadow-2xl">
            {content}
          </div>
        </div>
      )}
    </>
  );
}
