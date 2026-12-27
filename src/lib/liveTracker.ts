import { CouponSelection, Match } from './types';

export type LiveLegState = 'won' | 'winning' | 'losing' | 'lost' | 'pending';

export interface LiveLegEvaluation {
  state: LiveLegState;
  scoreText?: string;
  minuteText?: string;
  badgeText: string;
}

export function evaluateLegStatus(
  sel: CouponSelection,
  liveMatchMap: Map<string, Match>
): LiveLegEvaluation {
  const m = liveMatchMap.get(sel.matchId);
  if (!m || m.status === 'upcoming') {
    return { state: 'pending', badgeText: 'Başlamadı' };
  }

  const h = m.homeScore ?? 0;
  const a = m.awayScore ?? 0;
  const total = h + a;
  const isFinished = m.status === 'finished';
  const scoreText = `${h}-${a}`;
  const minuteText = isFinished ? 'MS' : m.statusDetail || 'CANLI';

  const market = sel.market.toLowerCase();

  // Combo Markets: MS 1 & 1.5 Üst / MS 2 & 2.5 Üst etc.
  if (market.includes('&')) {
    const [sidePart, goalPart] = market.split('&').map((s) => s.trim());
    const sideOk = sidePart.includes('1')
      ? h > a
      : sidePart.includes('2')
      ? a > h
      : h === a;
    const lineMatch = goalPart?.match(/(\d+(?:\.\d+)?)/);
    const line = lineMatch ? parseFloat(lineMatch[1]) : 1.5;
    const goalOk = goalPart?.includes('alt') ? total < line : total > line;
    const bothOk = sideOk && goalOk;
    return {
      state: isFinished ? (bothOk ? 'won' : 'lost') : bothOk ? 'winning' : 'losing',
      scoreText,
      minuteText,
      badgeText: isFinished ? (bothOk ? 'TUTTU' : 'YATTI') : bothOk ? 'TUTUYOR' : 'BEKLİYOR',
    };
  }

  // Team Goals (Ev 1.5 Üst / Dep 1.5 Üst)
  if (market.startsWith('ev 1.5')) {
    const hit = h >= 2;
    if (hit) return { state: 'won', scoreText, minuteText, badgeText: 'TUTTU' };
    if (isFinished) return { state: 'lost', scoreText, minuteText, badgeText: 'YATTI' };
    return { state: 'losing', scoreText, minuteText, badgeText: `${2 - h} ev golü lazım` };
  }
  if (market.startsWith('dep 1.5')) {
    const hit = a >= 2;
    if (hit) return { state: 'won', scoreText, minuteText, badgeText: 'TUTTU' };
    if (isFinished) return { state: 'lost', scoreText, minuteText, badgeText: 'YATTI' };
    return { state: 'losing', scoreText, minuteText, badgeText: `${2 - a} dep golü lazım` };
  }

  // Exact Score (Skor X-Y)
  if (market.startsWith('skor ')) {
    const target = market.replace('skor ', '').trim();
    const hit = `${h}-${a}` === target;
    if (isFinished) {
      return {
        state: hit ? 'won' : 'lost',
        scoreText,
        minuteText,
        badgeText: hit ? 'TUTTU' : 'YATTI',
      };
    }
    const [th, ta] = target.split('-').map(Number);
    if (!Number.isNaN(th) && !Number.isNaN(ta) && (h > th || a > ta)) {
      return { state: 'lost', scoreText, minuteText, badgeText: 'SKOR AŞILDI' };
    }
    return {
      state: hit ? 'winning' : 'losing',
      scoreText,
      minuteText,
      badgeText: hit ? 'SKOR TUTUYOR' : `HEDEF ${target}`,
    };
  }

  // Over / Under Goals or Points
  const overMatch = market.match(/(\d+(?:\.\d+)?)\s*üst/);
  if (overMatch && !market.includes('iy')) {
    const line = parseFloat(overMatch[1]);
    const hit = total > line;
    if (hit) {
      return { state: 'won', scoreText, minuteText, badgeText: 'TUTTU' };
    }
    if (isFinished) {
      return { state: 'lost', scoreText, minuteText, badgeText: 'YATTI' };
    }
    const needed = Math.ceil(line - total + 0.01);
    return {
      state: 'losing',
      scoreText,
      minuteText,
      badgeText: m.sport === 'football' ? `${needed} gol lazım` : `${needed} sayı lazım`,
    };
  }

  const underMatch = market.match(/(\d+(?:\.\d+)?)\s*alt/);
  if (underMatch) {
    const line = parseFloat(underMatch[1]);
    const busted = total > line;
    if (busted) {
      return { state: 'lost', scoreText, minuteText, badgeText: 'YATTI' };
    }
    return {
      state: isFinished ? 'won' : 'winning',
      scoreText,
      minuteText,
      badgeText: isFinished ? 'TUTTU' : 'ÖNDE',
    };
  }

  // BTTS (KG Var / KG Yok)
  if (market.includes('kg var')) {
    const hit = h >= 1 && a >= 1;
    if (hit) return { state: 'won', scoreText, minuteText, badgeText: 'TUTTU' };
    if (isFinished) return { state: 'lost', scoreText, minuteText, badgeText: 'YATTI' };
    return {
      state: 'losing',
      scoreText,
      minuteText,
      badgeText: h === 0 && a === 0 ? '2 gol lazım' : '1 gol lazım',
    };
  }

  if (market.includes('kg yok')) {
    const busted = h >= 1 && a >= 1;
    if (busted) return { state: 'lost', scoreText, minuteText, badgeText: 'YATTI' };
    return {
      state: isFinished ? 'won' : 'winning',
      scoreText,
      minuteText,
      badgeText: isFinished ? 'TUTTU' : 'ÖNDE',
    };
  }

  // Double Chance (1X / X2)
  if (market.includes('1x')) {
    const ok = h >= a;
    return {
      state: isFinished ? (ok ? 'won' : 'lost') : ok ? 'winning' : 'losing',
      scoreText,
      minuteText,
      badgeText: isFinished ? (ok ? 'TUTTU' : 'YATTI') : ok ? 'TUTUYOR' : 'GERİDE',
    };
  }
  if (market.includes('x2')) {
    const ok = a >= h;
    return {
      state: isFinished ? (ok ? 'won' : 'lost') : ok ? 'winning' : 'losing',
      scoreText,
      minuteText,
      badgeText: isFinished ? (ok ? 'TUTTU' : 'YATTI') : ok ? 'TUTUYOR' : 'GERİDE',
    };
  }

  // 1X2 (MS 1 / MS X / MS 2)
  if (market.startsWith('ms 1')) {
    const ok = h > a;
    return {
      state: isFinished ? (ok ? 'won' : 'lost') : ok ? 'winning' : 'losing',
      scoreText,
      minuteText,
      badgeText: isFinished ? (ok ? 'TUTTU' : 'YATTI') : ok ? 'ÖNDE' : 'GERİDE',
    };
  }
  if (market.startsWith('ms 2')) {
    const ok = a > h;
    return {
      state: isFinished ? (ok ? 'won' : 'lost') : ok ? 'winning' : 'losing',
      scoreText,
      minuteText,
      badgeText: isFinished ? (ok ? 'TUTTU' : 'YATTI') : ok ? 'ÖNDE' : 'GERİDE',
    };
  }
  if (market.includes('ms x') || market.includes('beraber')) {
    const ok = h === a;
    return {
      state: isFinished ? (ok ? 'won' : 'lost') : ok ? 'winning' : 'losing',
      scoreText,
      minuteText,
      badgeText: isFinished ? (ok ? 'TUTTU' : 'YATTI') : ok ? 'BERABERE' : 'FARK VAR',
    };
  }

  return { state: 'pending', scoreText, minuteText, badgeText: minuteText };
}
