import {
  AIPick,
  CouponAnalysisResult,
  CouponSelection,
  MarketRow,
  MatchAnalysis,
  MatchOdds,
  ScoreProb,
  SportType,
  TeamInfo,
} from './types';

function factorial(n: number): number {
  if (n <= 1) return 1;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function poisson(lambda: number, k: number): number {
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / factorial(k);
}

/**
 * Dixon-Coles low-score correlation adjustment (tau).
 * Standard Poisson underestimates 0-0 and 1-1 draws and overestimates 1-0 / 0-1 slightly.
 */
function dixonColesTau(
  x: number,
  y: number,
  lambda: number,
  mu: number,
  rho = -0.09
): number {
  if (x === 0 && y === 0) return 1 - lambda * mu * rho;
  if (x === 0 && y === 1) return 1 + lambda * rho;
  if (x === 1 && y === 0) return 1 + mu * rho;
  if (x === 1 && y === 1) return 1 - rho;
  return 1;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function roundOdds(prob: number, margin = 1.06): number {
  const safeProb = clamp(prob, 0.04, 0.93);
  const raw = 1 / (safeProb * margin);
  return Math.max(1.04, Math.round(raw * 100) / 100);
}

function computeKellyUnit(prob: number, odds: number): number {
  // Fractional Kelly (Quarter Kelly) scaled to 1..10 unit scale
  const b = odds - 1;
  if (b <= 0) return 1;
  const f = (prob * odds - 1) / b;
  if (f <= 0) return prob >= 0.65 ? 4 : prob >= 0.52 ? 2 : 1;
  return clamp(Math.round(f * 25 + prob * 5), 1, 10);
}

export function parseFormScore(form: string): number {
  if (!form || form.length === 0) return 0.5;
  const clean = form.toUpperCase().replace(/[^WDL]/g, '').slice(-5);
  if (!clean.length) return 0.5;
  // Recency-weighted form: latest matches matter more
  let pts = 0;
  let maxPts = 0;
  clean.split('').forEach((ch, idx) => {
    const w = 0.7 + idx * 0.15;
    maxPts += 3 * w;
    if (ch === 'W') pts += 3 * w;
    else if (ch === 'D') pts += 1 * w;
  });
  return maxPts > 0 ? pts / maxPts : 0.5;
}

export function parseRecordWinRate(record: string, sport: SportType): number {
  if (!record) return 0.5;
  const parts = record.split('-').map((n) => parseInt(n, 10));
  if (parts.some(isNaN)) return 0.5;

  if (sport === 'football' && parts.length >= 3) {
    const [w, d, l] = parts;
    const total = w + d + l;
    if (total === 0) return 0.5;
    return (w * 3 + d) / (total * 3);
  }
  if (parts.length >= 2) {
    const [w, l] = parts;
    const total = w + l;
    if (total === 0) return 0.5;
    return w / total;
  }
  return 0.5;
}

function seededOffset(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000;
  }
  return (hash / 1000 - 0.5) * 0.08;
}

export function formatFormTurkish(form: string): string {
  if (!form) return 'Veri yok';
  return form
    .toUpperCase()
    .replace(/[^WDL]/g, '')
    .slice(-5)
    .split('')
    .map((c) => (c === 'W' ? 'G' : c === 'D' ? 'B' : 'M'))
    .join('-');
}

function buildMotivationNote(home: TeamInfo, away: TeamInfo): string {
  const hs = home.standing;
  const as = away.standing;
  if (!hs || !as) {
    return 'Kupa / Avrupa veya lig dışı eşleşme; rotasyon ve kadro tercihleri maçın kaderini belirler.';
  }

  const notes: string[] = [];
  if (hs.rank <= 3 && as.rank <= 4) {
    notes.push(
      `Zirve / 6 puanlık dev kapışma (${hs.rank}. vs ${as.rank}. sıra). Kontrollü başlangıç ve yüksek kart/tansiyon beklenir.`
    );
  } else if (hs.rank <= 3) {
    notes.push(
      `${home.shortName} şampiyonluk/zirve yarışında (${hs.rank}. sıra, ${hs.points} puan) — puan kaybına tahammülü yok.`
    );
  } else if (as.rank <= 3) {
    notes.push(
      `${away.shortName} zirve takibinde (${as.rank}. sıra, ${as.points} puan) — deplasmanda da 3 puan için baskılı oynar.`
    );
  }

  const relegationCutoff = Math.max(14, hs.totalTeams - 3);
  if (hs.rank >= relegationCutoff && as.rank >= relegationCutoff) {
    notes.push(
      `Alt sıralarda ölüm-kalım maçı (${hs.rank}. vs ${as.rank}. sıra). Beraberlik korkusu tempoyu etkileyebilir.`
    );
  } else if (hs.rank >= relegationCutoff) {
    notes.push(
      `${home.shortName} düşme hattında (${hs.rank}. sıra) — evinde dirençli ve sert savunma kurgusu beklenir.`
    );
  } else if (as.rank >= relegationCutoff) {
    notes.push(
      `${away.shortName} düşme hattından kurtulma mücadelesinde (${as.rank}. sıra) — kapanıp kontraya çıkabilir.`
    );
  }

  if (notes.length === 0) {
    notes.push(
      `Lig sıralaması: ${home.shortName} ${hs.rank}. (${hs.points}p) — ${away.shortName} ${as.rank}. (${as.points}p). Orta/üst sıra pozisyon mücadelesi.`
    );
  }
  return notes.join(' ');
}

export function analyzeFootballMatch(
  home: TeamInfo,
  away: TeamInfo,
  rawOdds?: Partial<MatchOdds>,
  leagueAvgGoalsPerTeam = 1.38
): { odds: MatchOdds; analysis: MatchAnalysis } {
  const homeForm = parseFormScore(home.form);
  const awayForm = parseFormScore(away.form);
  const hasRealStandings = Boolean(
    home.standing &&
      away.standing &&
      home.standing.gamesPlayed >= 3 &&
      away.standing.gamesPlayed >= 3
  );

  let lambdaHome: number;
  let lambdaAway: number;

  if (hasRealStandings && home.standing && away.standing) {
    const hs = home.standing;
    const as = away.standing;
    const avg = Math.max(1.05, leagueAvgGoalsPerTeam);

    // Real attack & defense ratings relative to league average
    const homeAttack = hs.goalsForPerGame / avg;
    const homeDefense = hs.goalsAgainstPerGame / avg;
    const awayAttack = as.goalsForPerGame / avg;
    const awayDefense = as.goalsAgainstPerGame / avg;

    // Form momentum multiplier (0.88 .. 1.12)
    const homeMomentum = 0.88 + homeForm * 0.24;
    const awayMomentum = 0.88 + awayForm * 0.24;

    // Home field advantage (~1.13x attack, ~0.91x conceded)
    lambdaHome = clamp(
      avg * homeAttack * awayDefense * 1.13 * homeMomentum,
      0.38,
      3.35
    );
    lambdaAway = clamp(
      avg * awayAttack * homeDefense * 0.91 * awayMomentum,
      0.32,
      2.85
    );
  } else {
    const homeRec = home.winRate || parseRecordWinRate(home.record, 'football');
    const awayRec = away.winRate || parseRecordWinRate(away.record, 'football');
    const homeStrength = clamp(
      homeRec * 0.62 + homeForm * 0.38 + seededOffset(home.name),
      0.2,
      0.86
    );
    const awayStrength = clamp(
      awayRec * 0.62 + awayForm * 0.38 + seededOffset(away.name),
      0.2,
      0.86
    );
    lambdaHome = clamp(
      leagueAvgGoalsPerTeam *
        (0.7 + homeStrength * 0.95) *
        (1.24 - awayStrength * 0.46) *
        1.12,
      0.42,
      3.1
    );
    lambdaAway = clamp(
      leagueAvgGoalsPerTeam *
        (0.66 + awayStrength * 0.9) *
        (1.22 - homeStrength * 0.44) *
        0.92,
      0.35,
      2.65
    );
  }

  // Dixon-Coles Score Matrix (0..6 goals)
  let homeWinProb = 0;
  let drawProb = 0;
  let awayWinProb = 0;
  let over15Prob = 0;
  let over25Prob = 0;
  let over35Prob = 0;
  let bttsProb = 0;
  let totalMatrixProb = 0;
  const scoreList: ScoreProb[] = [];

  for (let h = 0; h <= 6; h++) {
    for (let a = 0; a <= 6; a++) {
      const baseP = poisson(lambdaHome, h) * poisson(lambdaAway, a);
      const p = Math.max(0, baseP * dixonColesTau(h, a, lambdaHome, lambdaAway));
      totalMatrixProb += p;
      scoreList.push({ score: `${h}-${a}`, probability: p });
    }
  }

  for (const item of scoreList) {
    const p = item.probability / (totalMatrixProb || 1);
    item.probability = Math.round(p * 1000) / 10;
    const [h, a] = item.score.split('-').map(Number);
    if (h > a) homeWinProb += p;
    else if (h === a) drawProb += p;
    else awayWinProb += p;
    if (h + a >= 2) over15Prob += p;
    if (h + a >= 3) over25Prob += p;
    if (h + a >= 4) over35Prob += p;
    if (h >= 1 && a >= 1) bttsProb += p;
  }

  scoreList.sort((a, b) => b.probability - a.probability);
  const topScores = scoreList.slice(0, 4);
  const predictedScore = topScores[0]?.score ?? '1-1';

  const isEstimated = !(rawOdds?.home && rawOdds?.away);
  const odds: MatchOdds = {
    home: rawOdds?.home ?? roundOdds(homeWinProb, 1.06),
    draw: rawOdds?.draw ?? roundOdds(drawProb, 1.07),
    away: rawOdds?.away ?? roundOdds(awayWinProb, 1.06),
    over15: roundOdds(over15Prob, 1.04),
    over25: rawOdds?.over25 ?? roundOdds(over25Prob, 1.05),
    under25: rawOdds?.under25 ?? roundOdds(1 - over25Prob, 1.05),
    over35: roundOdds(over35Prob, 1.06),
    bttsYes: rawOdds?.bttsYes ?? roundOdds(bttsProb, 1.05),
    bttsNo: rawOdds?.bttsNo ?? roundOdds(1 - bttsProb, 1.05),
    isEstimated,
  };

  const makeRow = (market: string, prob: number, mOdds: number): MarketRow => ({
    market,
    odds: mOdds,
    probability: Math.round(prob * 100),
    fairOdds: Math.round((1 / clamp(prob, 0.05, 0.95)) * 100) / 100,
    valueEdge: Math.round((prob * mOdds - 1) * 1000) / 10,
    kellyUnit: computeKellyUnit(prob, mOdds),
  });

  const marketTable: MarketRow[] = [
    makeRow('MS 1', homeWinProb, odds.home),
    makeRow('MS X', drawProb, odds.draw!),
    makeRow('MS 2', awayWinProb, odds.away),
    makeRow('1X Çifte Şans', homeWinProb + drawProb, roundOdds(homeWinProb + drawProb, 1.05)),
    makeRow('X2 Çifte Şans', awayWinProb + drawProb, roundOdds(awayWinProb + drawProb, 1.05)),
    makeRow('1.5 Üst', over15Prob, odds.over15!),
    makeRow('2.5 Üst', over25Prob, odds.over25!),
    makeRow('2.5 Alt', 1 - over25Prob, odds.under25!),
    makeRow('KG Var', bttsProb, odds.bttsYes!),
    makeRow('KG Yok', 1 - bttsProb, odds.bttsNo!),
  ];

  const candidateReasons: Record<string, string> = {
    'MS 1': `${home.shortName} ${
      home.standing
        ? `ligde maç başı ${home.standing.goalsForPerGame.toFixed(2)} gol atıp ${home.standing.goalsAgainstPerGame.toFixed(2)} yiyor`
        : 'evinde güçlü bir hücum profiline sahip'
    }; xG projeksiyonu ${lambdaHome.toFixed(2)} - ${lambdaAway.toFixed(2)}.`,
    'MS 2': `${away.shortName} deplasmanda da üstün kaliteye sahip (${lambdaAway.toFixed(2)} xG beklentisi).`,
    '1X Çifte Şans': `${home.shortName} yenilmeme olasılığı %${Math.round((homeWinProb + drawProb) * 100)}; kombine kuponlar için güvenli kalkan.`,
    'X2 Çifte Şans': `${away.shortName} deplasmanda kolay teslim olmuyor (%${Math.round((awayWinProb + drawProb) * 100)} yenilmeme).`,
    '2.5 Üst': `Toplam beklenen gol ${(lambdaHome + lambdaAway).toFixed(2)} xG — iki takımın da gol yeme/atma eğilimi yüksek tempoyu destekliyor.`,
    '2.5 Alt': `Toplam gol beklentisi sadece ${(lambdaHome + lambdaAway).toFixed(2)} xG; savunma disiplini yüksek, kısır skorlu maç adayı.`,
    'KG Var': `Her iki taraf da 1+ gol eşiğine çok yakın (${lambdaHome.toFixed(2)} vs ${lambdaAway.toFixed(2)} xG).`,
    'KG Yok': `En az bir takımın gol bulmakta zorlanması bekleniyor (KG Yok: %${Math.round((1 - bttsProb) * 100)}).`,
  };

  const pickable = marketTable
    .filter((r) => r.market !== '1.5 Üst' && r.market !== 'MS X' && r.odds >= 1.24)
    .map<AIPick>((r) => {
      const confidence: AIPick['confidence'] =
        r.probability >= 64
          ? 'Banko'
          : r.probability >= 53
          ? 'Güçlü'
          : r.valueEdge >= 2
          ? 'Değerli'
          : 'Sürpriz';
      return {
        market: r.market,
        odds: r.odds,
        probability: r.probability,
        valueEdge: r.valueEdge,
        kellyUnit: r.kellyUnit,
        confidence,
        reason: candidateReasons[r.market] ?? `${r.market} istatistiksel olarak öne çıkıyor.`,
      };
    });

  pickable.sort((a, b) => {
    const scoreA =
      a.probability * 0.78 +
      a.valueEdge * 1.8 +
      (a.odds >= 1.38 && a.odds <= 2.35 ? 11 : 0);
    const scoreB =
      b.probability * 0.78 +
      b.valueEdge * 1.8 +
      (b.odds >= 1.38 && b.odds <= 2.35 ? 11 : 0);
    return scoreB - scoreA;
  });

  const bestPick = pickable[0];
  const alternativePicks = pickable.slice(1, 3);

  const totalXg = lambdaHome + lambdaAway;
  const tacticalNote =
    totalXg >= 2.95
      ? `Yüksek tempolu ve geçiş oyununa açık maç profili (Toplam ${totalXg.toFixed(2)} xG). Erken gol gelirse maç 3.5 Üst bandına bile taşınabilir.`
      : totalXg <= 2.2
      ? `Düşük skorlu, taktik disiplin ve orta saha mücadelesi ağırlıklı senaryo (Toplam ${totalXg.toFixed(2)} xG). Tek gol maçı koparabilir.`
      : `Dengeli tempo bekleniyor (${totalXg.toFixed(2)} xG). Duran toplar ve ikinci yarı değişiklikleri sonucu belirleyebilir.`;

  const motivationNote = buildMotivationNote(home, away);

  const keyFactors: string[] = [
    `Dixon-Coles xG: ${home.shortName} ${lambdaHome.toFixed(2)} — ${lambdaAway.toFixed(2)} ${away.shortName} (En olası skor: ${predictedScore})`,
  ];
  if (home.standing && away.standing) {
    keyFactors.push(
      `Sezon Gol Ort.: ${home.shortName} ${home.standing.goalsForPerGame.toFixed(2)} at / ${home.standing.goalsAgainstPerGame.toFixed(2)} ye • ${away.shortName} ${away.standing.goalsForPerGame.toFixed(2)} at / ${away.standing.goalsAgainstPerGame.toFixed(2)} ye`
    );
    keyFactors.push(
      `Lig Sırası: ${home.shortName} ${home.standing.rank}. (${home.standing.points}p, AV ${home.standing.goalDiff >= 0 ? '+' : ''}${home.standing.goalDiff}) vs ${away.shortName} ${away.standing.rank}. (${away.standing.points}p, AV ${away.standing.goalDiff >= 0 ? '+' : ''}${away.standing.goalDiff})`
    );
  } else {
    keyFactors.push(
      `Son 5 Form: ${home.shortName} (${formatFormTurkish(home.form)}) vs ${away.shortName} (${formatFormTurkish(away.form)})`
    );
  }
  keyFactors.push(
    `Gol Marketleri: 1.5 Üst %${Math.round(over15Prob * 100)} • 2.5 Üst %${Math.round(over25Prob * 100)} • KG Var %${Math.round(bttsProb * 100)}`
  );

  const diff = Math.abs(homeWinProb - awayWinProb);
  const summary =
    diff < 0.1
      ? `${home.shortName} - ${away.shortName} denk güçlerin mücadelesi (%${Math.round(homeWinProb * 100)} vs %${Math.round(awayWinProb * 100)}). Taraf bahsinde risk yüksek; ${bestPick.market} daha rasyonel bir pozisyon.`
      : homeWinProb > awayWinProb
      ? `${home.shortName} gerçek gol verileri ve iç saha katsayısıyla (%${Math.round(homeWinProb * 100)}) maçın hakimi görünüyor. Modelin en değerli tercihi: ${bestPick.market} (${bestPick.odds.toFixed(2)}).`
      : `${away.shortName} deplasmanda olmasına rağmen hücum/savunma verimliliğiyle (%${Math.round(awayWinProb * 100)}) öne çıkıyor. ${bestPick.market} (${bestPick.odds.toFixed(2)}) güçlü değer sunuyor.`;

  const riskWarning =
    diff < 0.1
      ? 'Taraf dengesi çok yakın; kırmızı kart veya erken penaltı tüm senaryoyu tersine çevirebilir.'
      : isEstimated
      ? 'Büro oranları henüz açıklanmadığından piyasa modeliyle hesaplandı — kuponu onaylamadan önce İddaa oranını karşılaştır.'
      : 'Maça 45 dk kala resmi ilk 11 ve eksik stoper/kaleci bilgisini mutlaka kontrol et.';

  return {
    odds,
    analysis: {
      summary,
      tacticalNote,
      motivationNote,
      keyFactors,
      riskWarning,
      predictedScore,
      topScores,
      marketTable,
      homeWinProb: Math.round(homeWinProb * 100),
      drawProb: Math.round(drawProb * 100),
      awayWinProb: Math.round(awayWinProb * 100),
      over15Prob: Math.round(over15Prob * 100),
      over25Prob: Math.round(over25Prob * 100),
      over35Prob: Math.round(over35Prob * 100),
      bttsProb: Math.round(bttsProb * 100),
      expectedHomeGoals: Math.round(lambdaHome * 100) / 100,
      expectedAwayGoals: Math.round(lambdaAway * 100) / 100,
      bestPick,
      alternativePicks,
      riskLevel:
        bestPick.probability >= 64
          ? 'Düşük'
          : bestPick.probability >= 50
          ? 'Orta'
          : 'Yüksek',
      dataQuality: hasRealStandings
        ? 'Pro (Gerçek Lig İstatistiği)'
        : 'Standart (Form Bazlı)',
    },
  };
}

export function analyzeBasketballMatch(
  home: TeamInfo,
  away: TeamInfo,
  rawOdds?: Partial<MatchOdds>
): { odds: MatchOdds; analysis: MatchAnalysis } {
  const homeRec = home.winRate || parseRecordWinRate(home.record, 'basketball');
  const awayRec = away.winRate || parseRecordWinRate(away.record, 'basketball');
  const homeForm = parseFormScore(home.form);
  const awayForm = parseFormScore(away.form);

  const homeRating = clamp(homeRec * 0.68 + homeForm * 0.32 + 0.055, 0.15, 0.92);
  const awayRating = clamp(awayRec * 0.68 + awayForm * 0.32, 0.15, 0.92);

  const homeWinProb = clamp(homeRating / (homeRating + awayRating), 0.16, 0.86);
  const awayWinProb = 1 - homeWinProb;

  const totalLine =
    rawOdds?.totalLine ?? Math.round(219 + (homeRating + awayRating) * 11) + 0.5;
  const estHomePts = Math.round(totalLine / 2 + (homeWinProb - 0.5) * 18);
  const estAwayPts = Math.round(totalLine - estHomePts);

  const isEstimated = !(rawOdds?.home && rawOdds?.away);
  const odds: MatchOdds = {
    home: rawOdds?.home ?? roundOdds(homeWinProb, 1.05),
    away: rawOdds?.away ?? roundOdds(awayWinProb, 1.05),
    totalLine,
    isEstimated,
  };

  const makeRow = (market: string, prob: number, mOdds: number): MarketRow => ({
    market,
    odds: mOdds,
    probability: Math.round(prob * 100),
    fairOdds: Math.round((1 / clamp(prob, 0.05, 0.95)) * 100) / 100,
    valueEdge: Math.round((prob * mOdds - 1) * 1000) / 10,
    kellyUnit: computeKellyUnit(prob, mOdds),
  });

  const marketTable: MarketRow[] = [
    makeRow(`MS 1 (${home.shortName})`, homeWinProb, odds.home),
    makeRow(`MS 2 (${away.shortName})`, awayWinProb, odds.away),
    makeRow(`${totalLine} Üst`, 0.53, 1.85),
    makeRow(`${totalLine} Alt`, 0.47, 1.85),
  ];

  const homePick: AIPick = {
    market: `MS 1 (${home.shortName})`,
    odds: odds.home,
    probability: Math.round(homeWinProb * 100),
    valueEdge: marketTable[0].valueEdge,
    kellyUnit: marketTable[0].kellyUnit,
    confidence: homeWinProb >= 0.64 ? 'Banko' : homeWinProb >= 0.54 ? 'Güçlü' : 'Değerli',
    reason: `${home.shortName} ev sahibi avantajı ve galibiyet yüzdesiyle öne çıkıyor.`,
  };

  const awayPick: AIPick = {
    market: `MS 2 (${away.shortName})`,
    odds: odds.away,
    probability: Math.round(awayWinProb * 100),
    valueEdge: marketTable[1].valueEdge,
    kellyUnit: marketTable[1].kellyUnit,
    confidence: awayWinProb >= 0.62 ? 'Banko' : awayWinProb >= 0.53 ? 'Güçlü' : 'Sürpriz',
    reason: `${away.shortName} daha istikrarlı sezon derecesiyle deplasmanda favori.`,
  };

  const overPick: AIPick = {
    market: `${totalLine} Üst`,
    odds: 1.85,
    probability: 53,
    valueEdge: 0,
    kellyUnit: 3,
    confidence: 'Değerli',
    reason: `Hücum temposu ${totalLine} sayı baremini aşmaya yatkın.`,
  };

  const bestPick = homeWinProb >= awayWinProb ? homePick : awayPick;
  const alternativePicks = [homeWinProb >= awayWinProb ? awayPick : homePick, overPick];

  return {
    odds,
    analysis: {
      summary: `${home.name} - ${away.name} maçında ${bestPick.market} %${bestPick.probability} model olasılığıyla öne çıkıyor.`,
      tacticalNote: `Tahmini sayı bandı ${estHomePts} - ${estAwayPts}. Toplam sayı baremi ${totalLine} civarında dengeleniyor.`,
      motivationNote: `Sezon dereceleri: ${home.shortName} (${home.record || 'N/A'}) vs ${away.shortName} (${away.record || 'N/A'}).`,
      keyFactors: [
        `Sezon Derecesi: ${home.shortName} (${home.record || 'N/A'}) vs ${away.shortName} (${away.record || 'N/A'})`,
        `Projeksiyon Skor: ${estHomePts} - ${estAwayPts}`,
        `Toplam Sayı Baremi: ${totalLine}`,
      ],
      riskWarning: 'NBA maçlarında back-to-back (üst üste gün) yorgunluğu ve son dakika yıldız sakatlıkları sonucu doğrudan etkiler.',
      predictedScore: `${estHomePts}-${estAwayPts}`,
      topScores: [{ score: `${estHomePts}-${estAwayPts}`, probability: 100 }],
      marketTable,
      homeWinProb: Math.round(homeWinProb * 100),
      drawProb: 0,
      awayWinProb: Math.round(awayWinProb * 100),
      bestPick,
      alternativePicks,
      riskLevel: bestPick.probability >= 64 ? 'Düşük' : 'Orta',
      dataQuality: 'Standart (Form Bazlı)',
    },
  };
}

export function analyzeCoupon(
  selections: CouponSelection[],
  stake: number
): CouponAnalysisResult {
  if (selections.length === 0) {
    return {
      totalOdds: 0,
      stake,
      potentialPayout: 0,
      combinedProbability: 0,
      riskScore: 0,
      riskLabel: 'Sağlam Kupon',
      verdict: 'Kuponuna maç ekle, AI risk analizini anında çıkarsın.',
      weakestLink: null,
      suggestions: [],
      whatsappText: '',
    };
  }

  const totalOdds =
    Math.round(selections.reduce((acc, s) => acc * s.odds, 1) * 100) / 100;
  const potentialPayout = Math.round(totalOdds * stake * 100) / 100;

  const combinedProbRaw = selections.reduce(
    (acc, s) => acc * (s.probability / 100),
    1
  );
  const combinedProbability = Math.round(combinedProbRaw * 1000) / 10;

  const riskScore = Math.round(
    clamp(100 - combinedProbability * 1.15 + selections.length * 4, 12, 98)
  );

  let riskLabel: CouponAnalysisResult['riskLabel'] = 'Dengeli Kupon';
  if (riskScore < 38) riskLabel = 'Sağlam Kupon';
  else if (riskScore < 62) riskLabel = 'Dengeli Kupon';
  else if (riskScore < 80) riskLabel = 'Riskli Kupon';
  else riskLabel = 'Bomba / Sürpriz';

  const sortedByRisk = [...selections].sort((a, b) => a.probability - b.probability);
  const weakest = sortedByRisk[0];

  const suggestions: string[] = [];
  if (selections.length >= 5) {
    suggestions.push(
      `Kuponda ${selections.length} maç var. Kombine büyüdükçe tek golle yatma riski katlanır; 2 ayrı kupona bölmek daha sağlıklı.`
    );
  }
  if (weakest && weakest.probability < 50) {
    suggestions.push(
      `"${weakest.matchName} (${weakest.market})" %${weakest.probability} olasılıkla en kırılgan halka.`
    );
  }
  if (totalOdds >= 2.2 && totalOdds <= 5.5 && selections.length <= 3) {
    suggestions.push(
      'Oran ve maç sayısı dengesi gayet ideal. Arkadaş grubunun sağlam akşam kuponu olmaya aday!'
    );
  }
  if (suggestions.length === 0) {
    suggestions.push(
      'Kupon dengeli görünüyor. Maça 45 dk kala resmi ilk 11 listelerini kontrol et.'
    );
  }

  const verdict =
    riskLabel === 'Sağlam Kupon'
      ? `İstatistiksel tutma şansı yüksek (%${combinedProbability}). Gereksiz sürpriz yok, temiz kurgu.`
      : riskLabel === 'Dengeli Kupon'
      ? `${totalOdds} toplam oran için makul risk profili. En kritik eşik ${weakest.matchName} maçı olacak.`
      : riskLabel === 'Riskli Kupon'
      ? `Oran tatlı (${totalOdds}) ama bu kuponu "${weakest.matchName}" yatırabilir! Ufak misliyle dene.`
      : `Tam "tutarsa grup çıldırır" kuponu (${totalOdds} oran). Düşük tutarla keyiflik oyna!`;

  const lines = [
    `🔥 *KUPON AI ANALİZLİ KUPONUM* (${riskLabel})`,
    `━━━━━━━━━━━━━━━━━━`,
    ...selections.map(
      (s, i) =>
        `${i + 1}. ${s.leagueFlag} *${s.matchName}*\n   🎯 ${s.market} | Oran: *${s.odds.toFixed(2)}* (Model: %${s.probability})`
    ),
    `━━━━━━━━━━━━━━━━━━`,
    `📊 Toplam Oran: *${totalOdds.toFixed(2)}*`,
    `💰 Misli: *${stake} TL* → Kazanç: *${potentialPayout.toLocaleString('tr-TR')} TL*`,
    `⚠️ En Riskli Maç: ${weakest.matchName} (${weakest.market})`,
    `🤖 AI Yorumu: ${verdict}`,
  ];

  return {
    totalOdds,
    stake,
    potentialPayout,
    combinedProbability,
    riskScore,
    riskLabel,
    verdict,
    weakestLink: weakest
      ? {
          matchName: weakest.matchName,
          market: weakest.market,
          odds: weakest.odds,
          reason: `Kupon içindeki en düşük model olasılığına (%${weakest.probability}) sahip seçim.`,
        }
      : null,
    suggestions,
    whatsappText: lines.join('\n'),
  };
}
