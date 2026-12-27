import { CouponSelection } from './types';

export interface CouponPngOptions {
  selections: CouponSelection[];
  stake: number;
  totalOdds: number;
  potentialPayout: number;
  riskLabel: string;
  riskScore: number;
  hitProbability: number;
  systemLabel?: string;
  systemMinReturn?: number;
  systemMaxReturn?: number;
  author?: string;
  couponName?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function downloadCouponPng(opts: CouponPngOptions): void {
  if (typeof document === 'undefined' || opts.selections.length === 0) return;

  const width = 900;
  const headerH = 148;
  const rowH = 82;
  const footerH = opts.systemLabel ? 230 : 196;
  const height = headerH + opts.selections.length * rowH + footerH + 40;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Canvas background
  ctx.fillStyle = '#08090C';
  ctx.fillRect(0, 0, width, height);

  // Main card container
  const pad = 28;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;
  drawRoundedRect(ctx, pad, pad, cardW, cardH, 16);
  ctx.fillStyle = '#101217';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#1F2430';
  ctx.stroke();

  // Top emerald accent bar
  ctx.fillStyle = '#22C55E';
  ctx.fillRect(pad + 16, pad, cardW - 32, 4);

  // Header brand
  ctx.fillStyle = '#F4F6FA';
  ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('KUPON', pad + 30, pad + 56);

  // PRO badge
  drawRoundedRect(ctx, pad + 148, pad + 30, 56, 30, 6);
  ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.5)';
  ctx.stroke();
  ctx.fillStyle = '#22C55E';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText('PRO', pad + 161, pad + 51);

  // Subtitle / Date
  const dateStr = new Date().toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  ctx.fillStyle = '#8E97A8';
  ctx.font = '500 15px "Plus Jakarta Sans", system-ui, sans-serif';
  const subText = opts.author
    ? `${opts.author} • ${dateStr}`
    : `İstatistiksel İddaa Masası • ${dateStr}`;
  ctx.fillText(subText, pad + 30, pad + 88);

  // Risk badge top-right
  const riskColor =
    opts.riskScore < 40
      ? '#22C55E'
      : opts.riskScore < 65
      ? '#F59E0B'
      : '#EF4444';
  const badgeText = `${opts.riskLabel.toUpperCase()} • ${opts.riskScore}/100`;
  ctx.font = '700 14px "JetBrains Mono", monospace';
  const bw = ctx.measureText(badgeText).width + 26;
  drawRoundedRect(ctx, pad + cardW - bw - 30, pad + 34, bw, 34, 6);
  ctx.fillStyle = '#08090C';
  ctx.fill();
  ctx.strokeStyle = riskColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = riskColor;
  ctx.fillText(badgeText, pad + cardW - bw - 17, pad + 56);

  // Coupon custom name if present
  if (opts.couponName) {
    ctx.fillStyle = '#F4F6FA';
    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(opts.couponName.slice(0, 52), pad + 30, pad + 114);
  }

  // Divider line
  let y = pad + headerH - 12;
  ctx.strokeStyle = '#1F2430';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad + 24, y);
  ctx.lineTo(pad + cardW - 24, y);
  ctx.stroke();

  // Selections rows
  y += 16;
  opts.selections.forEach((sel, idx) => {
    drawRoundedRect(ctx, pad + 24, y, cardW - 48, rowH - 10, 10);
    ctx.fillStyle = '#08090C';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#1F2430';
    ctx.stroke();

    // Index + League
    ctx.fillStyle = '#5A6376';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(
      `#${idx + 1}  ${sel.countryCode} • ${sel.leagueName.toUpperCase()}`,
      pad + 42,
      y + 25
    );

    // Match Name
    ctx.fillStyle = '#F4F6FA';
    ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(sel.matchName.slice(0, 38), pad + 42, y + 53);

    // Market pill on right
    const marketText = sel.market;
    ctx.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
    const mw = ctx.measureText(marketText).width + 22;
    const oddX = pad + cardW - 42;
    const pillX = oddX - 105 - mw;
    drawRoundedRect(ctx, pillX, y + 20, mw, 32, 6);
    ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.45)';
    ctx.stroke();
    ctx.fillStyle = '#22C55E';
    ctx.fillText(marketText, pillX + 11, y + 41);

    // Odd value
    ctx.fillStyle = '#F4F6FA';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(sel.odds.toFixed(2), oddX, y + 43);

    ctx.fillStyle = '#5A6376';
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillText(`Model %${sel.probability}`, oddX, y + 61);
    ctx.textAlign = 'left';

    y += rowH;
  });

  // Footer totals box
  y += 10;
  const footBoxH = opts.systemLabel ? 156 : 124;
  drawRoundedRect(ctx, pad + 24, y, cardW - 48, footBoxH, 12);
  ctx.fillStyle = '#161922';
  ctx.fill();
  ctx.strokeStyle = '#2E3647';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const colW = (cardW - 48) / 3;
  const drawStat = (
    colIdx: number,
    label: string,
    value: string,
    valColor = '#F4F6FA'
  ) => {
    const cx = pad + 44 + colIdx * colW;
    ctx.fillStyle = '#8E97A8';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(label, cx, y + 36);
    ctx.fillStyle = valColor;
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.fillText(value, cx, y + 74);
  };

  drawStat(0, 'TOPLAM ORAN', opts.totalOdds.toFixed(2), '#F4F6FA');
  drawStat(1, 'MİSLİ', `${opts.stake.toLocaleString('tr-TR')} TL`, '#F4F6FA');
  drawStat(
    2,
    opts.systemLabel ? 'MAX. KAZANÇ' : 'TAHMİNİ KAZANÇ',
    `${Math.round(
      opts.systemLabel && opts.systemMaxReturn
        ? opts.systemMaxReturn
        : opts.potentialPayout
    ).toLocaleString('tr-TR')} TL`,
    '#22C55E'
  );

  // Monte Carlo / System strip
  ctx.fillStyle = '#8E97A8';
  ctx.font = '500 14px "JetBrains Mono", monospace';
  const bottomNote = opts.systemLabel
    ? `${opts.systemLabel.toUpperCase()} AKTİF • 1 Maç Yatsa Min: ${Math.round(
        opts.systemMinReturn ?? 0
      ).toLocaleString('tr-TR')} TL • Monte Carlo Tutma: %${opts.hitProbability.toFixed(1)}`
    : `Monte Carlo 10.000 Simülasyon Tutma Olasılığı: %${opts.hitProbability.toFixed(1)} • ${opts.selections.length} Maç Kombine`;
  ctx.fillText(bottomNote, pad + 44, y + (opts.systemLabel ? 116 : 106));

  if (opts.systemLabel) {
    ctx.fillStyle = '#22C55E';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText('1 MAÇ YATSA BİLE KORUMA AKTİF', pad + 44, y + 140);
  }

  // Disclaimer footer
  ctx.fillStyle = '#5A6376';
  ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    'KUPON PRO • Dixon-Coles xG & Monte Carlo Analiz Terminali (18+ Sorumlu Oyun)',
    pad + 30,
    pad + cardH - 18
  );

  // Download PNG
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.download = `kupon-pro-${stamp}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
