import {
  AIPick,
  CouponAnalysisResult,
  CouponSelection,
  CouponSimulationResult,
  CustomValueResult,
  MarketRow,
  MatchAnalysis,
  MatchOdds,
  ScoreProb,
  SportType,
  SystemBetBreakdown,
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
 * Corrects standard Poisson underestimation of 0-0 / 1-1 and slight overestimation of 1-0 / 0-1.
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
  const safeProb = clamp(prob, 0.04, 0.94);
  const raw = 1 / (safeProb * margin);
  return Math.max(1.04, Math.round(raw * 100) / 100);
}

function computeKellyUnit(prob: number, odds: number): number {
  const b = odds - 1;
  if (b <= 0) return 1;
  const edge = prob * odds - 1;
  const fullKelly = edge / b;
  if (fullKelly <= 0) {
    if (edge < -0.04) return 1;
    return prob >= 0.65 ? 3 : prob >= 0.52 ? 2 : 1;
  }
  const quarterKelly = fullKelly * 0.25;
  return clamp(Math.round(quarterKelly * 70 + prob * 3.5), 1, 10);
}

export function parseFormScore(form: string): number {
  if (!form || form.length === 0) return 0.5;
  const clean = form.toUpperCase().replace(/[^WDL]/g, '').slice(-5);
  if (!clean.length) return 0.5;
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
  const clean = form.toUpperCase().replace(/[^WDL]/g, '').slice(-5);
  if (!clean.length) return 'Veri yok';
  return clean
    .split('')
    .map((c) => (c === 'W' ? 'G' : c === 'D' ? 'B' : 'M'))
    .join('-');
}

function buildMotivationNote(home: TeamInfo, away: TeamInfo): string {
  const hs = home.standing;
  const as = away.standing;
  if (!hs || !as) {
    return 'Avrupa kupası veya puan tablosu dışı eşleşme; rotasyon düzeyi ve kadro derinliği maç ritmini belirler.';
  }

  const notes: string[] = [];
  if (hs.rank <= 3 && as.rank <= 4) {
    notes.push(
      `Üst sıra derbisi (${hs.rank}. vs ${as.rank}. sıra). İlk bölümde kontrollü blok savunması ve düşük riskli başlangıç beklenir.`
    );
  } else if (hs.rank <= 3) {
    notes.push(
      `${home.shortName} zirve yarışında (${hs.rank}. sıra, ${hs.points} puan, ${hs.ppg.toFixed(2)} p/m); iç sahada puan kaybı marjı dar.`
    );
  } else if (as.rank <= 3) {
    notes.push(
      `${away.shortName} üst sıra takibinde (${as.rank}. sıra, ${as.points} puan, ${as.ppg.toFixed(2)} p/m); deplasmanda sonuç odaklı baskı kurması beklenir.`
    );
  }

  const relegationCutoff = Math.max(14, hs.totalTeams - 3);
  if (hs.rank >= relegationCutoff && as.rank >= relegationCutoff) {
    notes.push(
      `Düşme hattı doğrudan eşleşmesi (${hs.rank}. vs ${as.rank}. sıra). Savunma önceliği oyun temposunu sınırlayabilir.`
    );
  } else if (hs.rank >= relegationCutoff) {
    notes.push(
      `${home.shortName} alt sıralardan çıkış arayışında (${hs.rank}. sıra); kendi sahasında temaslı ve kompakt savunma beklenir.`
    );
  } else if (as.rank >= relegationCutoff) {
    notes.push(
      `${away.shortName} düşme hattı baskısında (${as.rank}. sıra); düşük blok ve geçiş hücumu planı öne çıkar.`
    );
  }

  if (notes.length === 0) {
    notes.push(
      `Puan tablosu dengesi: ${home.shortName} ${hs.rank}. (${hs.points}p) — ${away.shortName} ${as.rank}. (${as.points}p). Pozisyon koruma odaklı karşılaşma.`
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

    // Combine attackIndex / defenseIndex with goals per game relative to league average
    const homeAttackRaw =
      hs.attackIndex > 0 ? hs.attackIndex / 100 : hs.goalsForPerGame / avg;
    const awayAttackRaw =
      as.attackIndex > 0 ? as.attackIndex / 100 : as.goalsForPerGame / avg;

    // Empirical Bayes shrinkage toward league mean (1.0) to prevent small-sample defensive collapse
    const rawHomeDef =
      hs.defenseIndex > 0
        ? clamp(100 / hs.defenseIndex, 0.55, 1.75)
        : clamp(hs.goalsAgainstPerGame / avg, 0.55, 1.75);
    const rawAwayDef =
      as.defenseIndex > 0
        ? clamp(100 / as.defenseIndex, 0.55, 1.75)
        : clamp(as.goalsAgainstPerGame / avg, 0.55, 1.75);

    const homeDefWeakness = clamp(rawHomeDef * 0.55 + 0.45, 0.74, 1.42);
    const awayDefWeakness = clamp(rawAwayDef * 0.55 + 0.45, 0.74, 1.42);

    const rawHomeAtt = homeAttackRaw * 0.65 + (hs.goalsForPerGame / avg) * 0.35;
    const rawAwayAtt = awayAttackRaw * 0.65 + (as.goalsForPerGame / avg) * 0.35;
    const homeAttack = clamp(rawHomeAtt * 0.55 + 0.45, 0.72, 1.48);
    const awayAttack = clamp(rawAwayAtt * 0.55 + 0.45, 0.72, 1.48);

    // Subtle PPG strength anchor + recency-weighted form momentum
    const ppgDelta = clamp((hs.ppg - as.ppg) * 0.04, -0.09, 0.09);
    const homeMomentum = 0.93 + homeForm * 0.14;
    const awayMomentum = 0.93 + awayForm * 0.14;

    // Home field adjustment (~1.11x home, ~0.92x away)
    lambdaHome = clamp(
      avg * homeAttack * awayDefWeakness * 1.11 * homeMomentum * (1 + ppgDelta),
      0.65,
      3.15
    );
    lambdaAway = clamp(
      avg * awayAttack * homeDefWeakness * 0.92 * awayMomentum * (1 - ppgDelta),
      0.55,
      2.65
    );
  } else {
    const homeRec = home.winRate || parseRecordWinRate(home.record, 'football');
    const awayRec = away.winRate || parseRecordWinRate(away.record, 'football');
    const homeStrength = clamp(
      homeRec * 0.62 + homeForm * 0.38 + seededOffset(home.name),
      0.25,
      0.85
    );
    const awayStrength = clamp(
      awayRec * 0.62 + awayForm * 0.38 + seededOffset(away.name),
      0.25,
      0.85
    );
    lambdaHome = clamp(
      leagueAvgGoalsPerTeam *
        (0.82 + homeStrength * 0.62) *
        (1.16 - awayStrength * 0.3) *
        1.1,
      0.75,
      2.95
    );
    lambdaAway = clamp(
      leagueAvgGoalsPerTeam *
        (0.78 + awayStrength * 0.58) *
        (1.14 - homeStrength * 0.28) *
        0.93,
      0.6,
      2.55
    );
  }

  // Anchor total expected goals to real bookmaker totalLine & 1X2 balance when provided
  let totalLambda = lambdaHome + lambdaAway;
  if (rawOdds?.home && rawOdds?.away) {
    const invH = 1 / rawOdds.home;
    const invA = 1 / rawOdds.away;
    const marketHomeShare = clamp(invH / (invH + invA), 0.22, 0.78);
    const modelHomeShare = lambdaHome / (totalLambda || 1);
    const blendedShare = modelHomeShare * 0.62 + marketHomeShare * 0.38;
    lambdaHome = totalLambda * blendedShare;
    lambdaAway = totalLambda * (1 - blendedShare);
  }
  if (rawOdds?.totalLine && rawOdds.totalLine >= 1.5 && rawOdds.totalLine <= 4.5) {
    const marketImpliedTotal = rawOdds.totalLine + 0.08;
    const blendedTotal = totalLambda * 0.52 + marketImpliedTotal * 0.48;
    const scale = blendedTotal / (totalLambda || 1);
    lambdaHome *= scale;
    lambdaAway *= scale;
    totalLambda = lambdaHome + lambdaAway;
  }
  if (totalLambda < 2.1) {
    const scale = 2.1 / (totalLambda || 1);
    lambdaHome *= scale;
    lambdaAway *= scale;
  } else if (totalLambda > 4.1) {
    const scale = 4.1 / totalLambda;
    lambdaHome *= scale;
    lambdaAway *= scale;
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

  const rawProbs: Array<{ home: number; away: number; rawP: number }> = [];

  for (let h = 0; h <= 6; h++) {
    for (let a = 0; a <= 6; a++) {
      const baseP = poisson(lambdaHome, h) * poisson(lambdaAway, a);
      const p = Math.max(0, baseP * dixonColesTau(h, a, lambdaHome, lambdaAway));
      totalMatrixProb += p;
      rawProbs.push({ home: h, away: a, rawP: p });
    }
  }

  const scoreMatrix: number[][] = Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => 0)
  );
  const scoreList: ScoreProb[] = [];
  const norm = totalMatrixProb || 1;

  for (const item of rawProbs) {
    const p = item.rawP / norm;
    const pct = Math.round(p * 1000) / 10;
    const h = item.home;
    const a = item.away;

    if (h <= 4 && a <= 4) {
      scoreMatrix[h][a] = pct;
    }

    scoreList.push({
      score: `${h}-${a}`,
      home: h,
      away: a,
      probability: pct,
    });

    if (h > a) homeWinProb += p;
    else if (h === a) drawProb += p;
    else awayWinProb += p;
    if (h + a >= 2) over15Prob += p;
    if (h + a >= 3) over25Prob += p;
    if (h + a >= 4) over35Prob += p;
    if (h >= 1 && a >= 1) bttsProb += p;
  }

  // Turkish İddaa Popular Combo & Team-Goal Probabilities from exact Dixon-Coles matrix
  let ms1Over15Prob = 0;
  let ms2Over15Prob = 0;
  let ms1Over25Prob = 0;
  let ms2Over25Prob = 0;
  let homeOver15Prob = 0;
  let awayOver15Prob = 0;
  for (const item of rawProbs) {
    const p = item.rawP / norm;
    const h = item.home;
    const a = item.away;
    if (h > a && h + a >= 2) ms1Over15Prob += p;
    if (a > h && h + a >= 2) ms2Over15Prob += p;
    if (h > a && h + a >= 3) ms1Over25Prob += p;
    if (a > h && h + a >= 3) ms2Over25Prob += p;
    if (h >= 2) homeOver15Prob += p;
    if (a >= 2) awayOver15Prob += p;
  }

  // Exact HT/FT (İY/MS) via 44% 1st-half / 56% 2nd-half Poisson split
  const lH1 = lambdaHome * 0.44;
  const lA1 = lambdaAway * 0.44;
  const lH2 = lambdaHome * 0.56;
  const lA2 = lambdaAway * 0.56;
  let htft11 = 0;
  let htftX1 = 0;
  let htftX2 = 0;
  let htft22 = 0;
  for (let h1 = 0; h1 <= 3; h1++) {
    for (let a1 = 0; a1 <= 3; a1++) {
      const p1 = poisson(lH1, h1) * poisson(lA1, a1);
      for (let h2 = 0; h2 <= 4; h2++) {
        for (let a2 = 0; a2 <= 4; a2++) {
          const p2 = poisson(lH2, h2) * poisson(lA2, a2);
          const pTot = p1 * p2;
          const fh = h1 + h2;
          const fa = a1 + a2;
          if (h1 > a1 && fh > fa) htft11 += pTot;
          else if (h1 === a1 && fh > fa) htftX1 += pTot;
          else if (h1 === a1 && fa > fh) htftX2 += pTot;
          else if (a1 > h1 && fa > fh) htft22 += pTot;
        }
      }
    }
  }

  // Blend Dixon-Coles probabilities with Devigged Sharp Bookmaker Consensus (75% market / 25% model)
  // so we respect real lineups, injuries, and sharp money instead of blindly fighting the market
  if (rawOdds?.home && rawOdds?.away && rawOdds?.draw) {
    const invH = 1 / rawOdds.home;
    const invD = 1 / rawOdds.draw;
    const invA = 1 / rawOdds.away;
    const invSum = invH + invD + invA;
    if (invSum > 0) {
      const mH = invH / invSum;
      const mD = invD / invSum;
      const mA = invA / invSum;
      homeWinProb = mH * 0.75 + homeWinProb * 0.25;
      drawProb = mD * 0.75 + drawProb * 0.25;
      awayWinProb = mA * 0.75 + awayWinProb * 0.25;
      const reNorm = homeWinProb + drawProb + awayWinProb || 1;
      homeWinProb /= reNorm;
      drawProb /= reNorm;
      awayWinProb /= reNorm;
    }
  }
  if (rawOdds?.over25 && rawOdds?.under25) {
    const invO = 1 / rawOdds.over25;
    const invU = 1 / rawOdds.under25;
    const invSum = invO + invU;
    if (invSum > 0) {
      const mO25 = invO / invSum;
      over25Prob = mO25 * 0.75 + over25Prob * 0.25;
    }
  }

  // First-half Over 0.5 Goals (~44% of expected full-match goals)
  const firstHalfOver05ProbRaw = clamp(
    1 - Math.exp(-0.44 * (lambdaHome + lambdaAway)),
    0.3,
    0.94
  );

  scoreList.sort((a, b) => b.probability - a.probability);
  const topScores = scoreList.slice(0, 5);
  const predictedScore = topScores[0]?.score ?? '1-1';

  const isEstimated = !(rawOdds?.home && rawOdds?.away);
  const odds: MatchOdds = {
    home: rawOdds?.home ?? roundOdds(homeWinProb, 1.06),
    draw: rawOdds?.draw ?? roundOdds(drawProb, 1.07),
    away: rawOdds?.away ?? roundOdds(awayWinProb, 1.06),
    over15: rawOdds?.over15 ?? roundOdds(over15Prob, 1.04),
    over25: rawOdds?.over25 ?? roundOdds(over25Prob, 1.05),
    under25: rawOdds?.under25 ?? roundOdds(1 - over25Prob, 1.05),
    over35: rawOdds?.over35 ?? roundOdds(over35Prob, 1.06),
    bttsYes: rawOdds?.bttsYes ?? roundOdds(bttsProb, 1.05),
    bttsNo: rawOdds?.bttsNo ?? roundOdds(1 - bttsProb, 1.05),
    totalLine: rawOdds?.totalLine,
    isEstimated,
    ...(rawOdds?.movements ? { movements: rawOdds.movements } : {}),
    ...(rawOdds?.biggestDrop ? { biggestDrop: rawOdds.biggestDrop } : {}),
  };

  const makeRow = (
    market: string,
    category: MarketRow['category'],
    prob: number,
    mOdds: number
  ): MarketRow => ({
    market,
    category,
    odds: mOdds,
    probability: Math.round(prob * 100),
    fairOdds: Math.round((1 / clamp(prob, 0.04, 0.96)) * 100) / 100,
    valueEdge: Math.round((prob * mOdds - 1) * 1000) / 10,
    kellyUnit: computeKellyUnit(prob, mOdds),
  });

  const marketTable: MarketRow[] = [
    makeRow('MS 1', 'taraf', homeWinProb, odds.home),
    makeRow('MS X', 'taraf', drawProb, odds.draw!),
    makeRow('MS 2', 'taraf', awayWinProb, odds.away),
    makeRow(
      '1X Çifte Şans',
      'taraf',
      homeWinProb + drawProb,
      roundOdds(homeWinProb + drawProb, 1.05)
    ),
    makeRow(
      'X2 Çifte Şans',
      'taraf',
      awayWinProb + drawProb,
      roundOdds(awayWinProb + drawProb, 1.05)
    ),
    makeRow('1.5 Üst', 'gol', over15Prob, odds.over15!),
    makeRow('2.5 Üst', 'gol', over25Prob, odds.over25!),
    makeRow('2.5 Alt', 'gol', 1 - over25Prob, odds.under25!),
    makeRow('3.5 Üst', 'gol', over35Prob, odds.over35!),
    makeRow(
      'İY 0.5 Üst',
      'gol',
      firstHalfOver05ProbRaw,
      roundOdds(firstHalfOver05ProbRaw, 1.05)
    ),
    makeRow('KG Var', 'ozel', bttsProb, odds.bttsYes!),
    makeRow('KG Yok', 'ozel', 1 - bttsProb, odds.bttsNo!),
    makeRow('MS 1 & 1.5 Üst', 'ozel', ms1Over15Prob, roundOdds(ms1Over15Prob, 1.07)),
    makeRow('MS 2 & 1.5 Üst', 'ozel', ms2Over15Prob, roundOdds(ms2Over15Prob, 1.07)),
    makeRow('MS 1 & 2.5 Üst', 'ozel', ms1Over25Prob, roundOdds(ms1Over25Prob, 1.08)),
    makeRow('MS 2 & 2.5 Üst', 'ozel', ms2Over25Prob, roundOdds(ms2Over25Prob, 1.08)),
    makeRow('Ev 1.5 Üst', 'ozel', homeOver15Prob, roundOdds(homeOver15Prob, 1.06)),
    makeRow('Dep 1.5 Üst', 'ozel', awayOver15Prob, roundOdds(awayOver15Prob, 1.06)),
    makeRow('İY/MS 1/1', 'ozel', htft11, roundOdds(htft11, 1.09)),
    makeRow('İY/MS X/1', 'ozel', htftX1, roundOdds(htftX1, 1.1)),
    makeRow('İY/MS X/2', 'ozel', htftX2, roundOdds(htftX2, 1.1)),
    makeRow('İY/MS 2/2', 'ozel', htft22, roundOdds(htft22, 1.09)),
  ];

  const totalXg = lambdaHome + lambdaAway;

  const candidateReasons: Record<string, string> = {
    'MS 1': `${home.shortName} ${
      home.standing
        ? `ligde ${home.standing.goalsForPerGame.toFixed(2)} gol/maç üretip ${home.standing.goalsAgainstPerGame.toFixed(2)} gol yiyor (Hücum Endeksi: ${home.standing.attackIndex})`
        : 'evinde daha yüksek hücum verimliliği üretiyor'
    }; xG projeksiyonu ${lambdaHome.toFixed(2)} - ${lambdaAway.toFixed(2)}.`,
    'MS 2': `${away.shortName} deplasmanda da skor üstünlüğü kurabilecek profilde (${lambdaAway.toFixed(2)} xG beklentisi).`,
    '1X Çifte Şans': `${home.shortName} kaybetmeme olasılığı %${Math.round(
      (homeWinProb + drawProb) * 100
    )}; kombine kuponlarda varyansı düşüren tercih.`,
    'X2 Çifte Şans': `${away.shortName} deplasmanda dirençli profil çiziyor (%${Math.round(
      (awayWinProb + drawProb) * 100
    )} kaybetmeme olasılığı).`,
    '2.5 Üst': `Toplam beklenen gol ${totalXg.toFixed(2)} xG; her iki takımın hücum-savunma dengesi yüksek skorlu senaryoyu destekliyor.`,
    '2.5 Alt': `Toplam gol beklentisi ${totalXg.toFixed(2)} xG ile sınırlı; savunma disiplini düşük skor ihtimalini öne çıkarıyor.`,
    '3.5 Üst': `Yüksek gol projeksiyonu (${totalXg.toFixed(2)} xG) üst baremde değerli oran üretiyor.`,
    'İY 0.5 Üst': `İlk 45 dakika gol beklentisi ${(totalXg * 0.44).toFixed(2)} xG (%${Math.round(
      firstHalfOver05ProbRaw * 100
    )} olasılık).`,
    'KG Var': `İki taraf da 1+ gol eşiğine yakın (${lambdaHome.toFixed(2)} vs ${lambdaAway.toFixed(2)} xG).`,
    'KG Yok': `En az bir ekibin skor üretmekte zorlanması bekleniyor (KG Yok: %${Math.round(
      (1 - bttsProb) * 100
    )}).`,
  };

  const pickable = marketTable
    .filter(
      (r) =>
        r.market !== 'MS X' &&
        r.market !== '3.5 Üst' &&
        !r.market.startsWith('İY/MS') &&
        r.odds >= 1.24 &&
        r.odds <= 2.75
    )
    .map<AIPick>((r) => {
      const confidence: AIPick['confidence'] =
        r.probability >= 66
          ? 'Banko'
          : r.probability >= 55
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
        reason:
          candidateReasons[r.market] ??
          `${r.market} piyasa ve Dixon-Coles konsensüsüyle öne çıkıyor.`,
      };
    });

  pickable.sort((a, b) => {
    // Prioritize high-hit-rate consensus markets (MS 1/2, 1X/X2, 1.5Ü, 2.5Ü) over fragile coinflips
    const safetyBonus = (m: string) =>
      m === 'MS 1' || m === 'MS 2' || m.includes('Çifte Şans')
        ? 8
        : m === '1.5 Üst' || m === '2.5 Üst' || m === 'MS 1 & 1.5 Üst' || m === 'MS 2 & 1.5 Üst'
        ? 6
        : m === '2.5 Alt' || m === 'KG Yok'
        ? -4
        : 0;
    const scoreA =
      a.probability * 0.92 +
      Math.max(-3, Math.min(6, a.valueEdge)) * 1.1 +
      safetyBonus(a.market) +
      (a.odds >= 1.32 && a.odds <= 2.15 ? 7 : 0);
    const scoreB =
      b.probability * 0.92 +
      Math.max(-3, Math.min(6, b.valueEdge)) * 1.1 +
      safetyBonus(b.market) +
      (b.odds >= 1.32 && b.odds <= 2.15 ? 7 : 0);
    return scoreB - scoreA;
  });

  const bestPick = pickable[0];
  const alternativePicks = pickable.slice(1, 3);

  const tacticalNote =
    totalXg >= 2.95
      ? `Yüksek tempolu ve geçiş oyununa açık profil (Toplam ${totalXg.toFixed(2)} xG). Erken gol senaryosunda skor 3.5 Üst bandına kayabilir.`
      : totalXg <= 2.2
      ? `Düşük skorlu, taktik disiplin ve orta saha kontrolü ağırlıklı senaryo (Toplam ${totalXg.toFixed(2)} xG). Tek gol sonucu belirleyebilir.`
      : `Dengeli tempo bekleniyor (${totalXg.toFixed(2)} xG). Duran toplar ve ikinci yarı hamleleri dengeyi bozabilir.`;

  const motivationNote = buildMotivationNote(home, away);

  const keyFactors: string[] = [
    `Dixon-Coles xG: ${home.shortName} ${lambdaHome.toFixed(2)} — ${lambdaAway.toFixed(2)} ${away.shortName} (En olası skor: ${predictedScore})`,
  ];
  if (home.standing && away.standing) {
    keyFactors.push(
      `Sezon Gol Ort.: ${home.shortName} ${home.standing.goalsForPerGame.toFixed(2)} at / ${home.standing.goalsAgainstPerGame.toFixed(2)} ye (Hücum ${home.standing.attackIndex}, Savunma ${home.standing.defenseIndex}) | ${away.shortName} ${away.standing.goalsForPerGame.toFixed(2)} at / ${away.standing.goalsAgainstPerGame.toFixed(2)} ye (Hücum ${away.standing.attackIndex}, Savunma ${away.standing.defenseIndex})`
    );
    keyFactors.push(
      `Lig Sırası: ${home.shortName} ${home.standing.rank}. (${home.standing.points}p, AV ${home.standing.goalDiff >= 0 ? '+' : ''}${home.standing.goalDiff}) — ${away.shortName} ${away.standing.rank}. (${away.standing.points}p, AV ${away.standing.goalDiff >= 0 ? '+' : ''}${away.standing.goalDiff})`
    );
  } else {
    keyFactors.push(
      `Son 5 Form: ${home.shortName} (${formatFormTurkish(home.form)}) — ${away.shortName} (${formatFormTurkish(away.form)})`
    );
  }
  keyFactors.push(
    `Gol Olasılıkları: İY 0.5 Üst %${Math.round(firstHalfOver05ProbRaw * 100)} | 2.5 Üst %${Math.round(over25Prob * 100)} | KG Var %${Math.round(bttsProb * 100)}`
  );

  const diff = Math.abs(homeWinProb - awayWinProb);
  const summary =
    diff < 0.1
      ? `${home.shortName} - ${away.shortName} dengeli güç profilleri (%${Math.round(homeWinProb * 100)} vs %${Math.round(awayWinProb * 100)}). Taraf riski yerine ${bestPick.market} daha rasyonel bir pozisyon.`
      : homeWinProb > awayWinProb
      ? `${home.shortName} gol verimliliği ve iç saha katsayısıyla (%${Math.round(homeWinProb * 100)}) üstün taraf. Modelin öncelikli tercihi: ${bestPick.market} (${bestPick.odds.toFixed(2)}).`
      : `${away.shortName} deplasman faktörüne rağmen hücum-savunma dengesinde (%${Math.round(awayWinProb * 100)}) öne çıkıyor. ${bestPick.market} (${bestPick.odds.toFixed(2)}) en verimli tercih.`;

  const riskWarning =
    diff < 0.1
      ? 'Taraf olasılıkları birbirine çok yakın; erken kart veya duran top golü tüm dengeyi değiştirebilir.'
      : isEstimated
      ? 'Canlı piyasa oranları henüz yayınlanmadığından adil model oranı kullanıldı; onay öncesi güncel İddaa oranını kontrol et.'
      : 'Başlama saatinden 45 dakika önce resmi ilk 11 ve stoper/kaleci eksiklerini kontrol et.';

  // Spotlight score (0..100): derbies, strong edges, tempo, data richness
  let spotlight = 42;
  if (home.standing && away.standing) {
    const hr = home.standing.rank;
    const ar = away.standing.rank;
    if (hr <= 4 && ar <= 4) spotlight += 26;
    else if (hr <= 6 && ar <= 6) spotlight += 17;
    else if (hr <= 3 || ar <= 3) spotlight += 10;
    else if (
      hr >= Math.max(14, home.standing.totalTeams - 3) &&
      ar >= Math.max(14, away.standing.totalTeams - 3)
    ) {
      spotlight += 8;
    }
    spotlight += 5;
  }
  const maxPositiveEdge = Math.max(0, ...marketTable.map((r) => r.valueEdge));
  spotlight += Math.min(14, maxPositiveEdge * 1.6);
  if (bestPick.probability >= 64) spotlight += 7;
  if (totalXg >= 2.9) spotlight += 5;
  if (!isEstimated) spotlight += 5;
  const spotlightScore = Math.round(clamp(spotlight, 25, 99));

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
      scoreMatrix,
      marketTable,
      homeWinProb: Math.round(homeWinProb * 100),
      drawProb: Math.round(drawProb * 100),
      awayWinProb: Math.round(awayWinProb * 100),
      over15Prob: Math.round(over15Prob * 100),
      over25Prob: Math.round(over25Prob * 100),
      over35Prob: Math.round(over35Prob * 100),
      bttsProb: Math.round(bttsProb * 100),
      firstHalfOver05Prob: Math.round(firstHalfOver05ProbRaw * 100),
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
      dataQuality: hasRealStandings ? 'Pro' : 'Standart',
      spotlightScore,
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

  const homeRating = clamp(homeRec * 0.72 + homeForm * 0.28 + 0.045, 0.12, 0.92);
  const awayRating = clamp(awayRec * 0.72 + awayForm * 0.28, 0.12, 0.92);

  // Bill James Log5 formula for realistic basketball win probabilities
  const log5Num = homeRating * (1 - awayRating);
  const log5Den = log5Num + awayRating * (1 - homeRating);
  const statHomeProb = clamp(log5Den > 0 ? log5Num / log5Den : 0.5, 0.08, 0.92);

  // Blend with real bookmaker implied probability when live DraftKings/ESPN odds exist
  let homeWinProb = statHomeProb;
  if (rawOdds?.home && rawOdds?.away) {
    const invH = 1 / rawOdds.home;
    const invA = 1 / rawOdds.away;
    const marketHomeProb = invH / (invH + invA);
    homeWinProb = clamp(marketHomeProb * 0.62 + statHomeProb * 0.38, 0.06, 0.94);
  }
  const awayWinProb = 1 - homeWinProb;

  const totalLine =
    rawOdds?.totalLine ?? Math.round(218 + (homeRating + awayRating) * 11) + 0.5;
  const spreadMargin = (homeWinProb - 0.5) * 18;
  const estHomePts = Math.round(totalLine / 2 + spreadMargin / 2);
  const estAwayPts = Math.round(totalLine - estHomePts);

  const overProb = clamp(0.49 + ((homeRating + awayRating) - 1.0) * 0.08, 0.44, 0.58);
  const underProb = 1 - overProb;

  const favIsHome = homeWinProb >= awayWinProb;
  const favName = favIsHome ? home.shortName : away.shortName;
  const handicapLine = Math.max(2.5, Math.floor(Math.abs(spreadMargin) * 0.65) + 0.5);
  const handicapProb = clamp(Math.max(homeWinProb, awayWinProb) - 0.09, 0.42, 0.72);

  const isEstimated = !(rawOdds?.home && rawOdds?.away);
  const odds: MatchOdds = {
    home: rawOdds?.home ?? roundOdds(homeWinProb, 1.05),
    away: rawOdds?.away ?? roundOdds(awayWinProb, 1.05),
    totalLine,
    isEstimated,
    ...(rawOdds?.movements ? { movements: rawOdds.movements } : {}),
    ...(rawOdds?.biggestDrop ? { biggestDrop: rawOdds.biggestDrop } : {}),
  };

  const makeRow = (
    market: string,
    category: MarketRow['category'],
    prob: number,
    mOdds: number
  ): MarketRow => ({
    market,
    category,
    odds: mOdds,
    probability: Math.round(prob * 100),
    fairOdds: Math.round((1 / clamp(prob, 0.05, 0.95)) * 100) / 100,
    valueEdge: Math.round((prob * mOdds - 1) * 1000) / 10,
    kellyUnit: computeKellyUnit(prob, mOdds),
  });

  const marketTable: MarketRow[] = [
    makeRow(`MS 1 (${home.shortName})`, 'taraf', homeWinProb, odds.home),
    makeRow(`MS 2 (${away.shortName})`, 'taraf', awayWinProb, odds.away),
    makeRow(`${totalLine} Üst`, 'gol', overProb, roundOdds(overProb, 1.05)),
    makeRow(`${totalLine} Alt`, 'gol', underProb, roundOdds(underProb, 1.05)),
    makeRow(
      `${favName} -${handicapLine} Hnd`,
      'ozel',
      handicapProb,
      roundOdds(handicapProb, 1.05)
    ),
  ];

  const homePick: AIPick = {
    market: `MS 1 (${home.shortName})`,
    odds: odds.home,
    probability: Math.round(homeWinProb * 100),
    valueEdge: marketTable[0].valueEdge,
    kellyUnit: marketTable[0].kellyUnit,
    confidence:
      homeWinProb >= 0.64 ? 'Banko' : homeWinProb >= 0.54 ? 'Güçlü' : 'Değerli',
    reason: `${home.shortName} saha avantajı ve sezon galibiyet yüzdesiyle öne çıkıyor (${home.record || 'N/A'}).`,
  };

  const awayPick: AIPick = {
    market: `MS 2 (${away.shortName})`,
    odds: odds.away,
    probability: Math.round(awayWinProb * 100),
    valueEdge: marketTable[1].valueEdge,
    kellyUnit: marketTable[1].kellyUnit,
    confidence:
      awayWinProb >= 0.62 ? 'Banko' : awayWinProb >= 0.53 ? 'Güçlü' : 'Sürpriz',
    reason: `${away.shortName} daha istikrarlı sezon derecesiyle deplasmanda avantajlı (${away.record || 'N/A'}).`,
  };

  const totalRow = overProb >= underProb ? marketTable[2] : marketTable[3];
  const totalPick: AIPick = {
    market: totalRow.market,
    odds: totalRow.odds,
    probability: totalRow.probability,
    valueEdge: totalRow.valueEdge,
    kellyUnit: totalRow.kellyUnit,
    confidence: 'Değerli',
    reason: `Tahmini tempo ${totalLine} sayı baremi civarında dengeleniyor (Projeksiyon: ${estHomePts + estAwayPts} sayı).`,
  };

  const bestPick = favIsHome ? homePick : awayPick;
  const alternativePicks = [favIsHome ? awayPick : homePick, totalPick];

  const topScores: ScoreProb[] = [
    {
      score: `${estHomePts}-${estAwayPts}`,
      home: estHomePts,
      away: estAwayPts,
      probability: 18.5,
    },
    {
      score: `${estHomePts + 4}-${estAwayPts - 2}`,
      home: estHomePts + 4,
      away: estAwayPts - 2,
      probability: 13.2,
    },
    {
      score: `${estHomePts - 3}-${estAwayPts + 3}`,
      home: estHomePts - 3,
      away: estAwayPts + 3,
      probability: 11.4,
    },
  ];

  let spotlight = 44;
  if (homeRec >= 0.58 && awayRec >= 0.58) spotlight += 24;
  else if (homeRec >= 0.55 || awayRec >= 0.55) spotlight += 12;
  if (bestPick.probability >= 64) spotlight += 8;
  if (!isEstimated) spotlight += 6;
  const spotlightScore = Math.round(clamp(spotlight, 30, 96));

  return {
    odds,
    analysis: {
      summary: `${home.name} - ${away.name} karşılaşmasında ${bestPick.market} %${bestPick.probability} model olasılığıyla öncelikli tercih.`,
      tacticalNote: `Tahmini skor bandı ${estHomePts} - ${estAwayPts}. Toplam sayı çizgisi ${totalLine} seviyesinde konumlanıyor.`,
      motivationNote: `Sezon dereceleri: ${home.shortName} (${home.record || 'Veri yok'}) — ${away.shortName} (${away.record || 'Veri yok'}).`,
      keyFactors: [
        `Sezon Derecesi: ${home.shortName} (${home.record || 'Veri yok'}) — ${away.shortName} (${away.record || 'Veri yok'})`,
        `Skor Projeksiyonu: ${estHomePts} - ${estAwayPts} (Fark: ${Math.abs(estHomePts - estAwayPts)} sayı)`,
        `Toplam Sayı Baremi: ${totalLine} | Handikap Eşiği: ${favName} -${handicapLine}`,
      ],
      riskWarning:
        'NBA takviminde üst üste maç (back-to-back) yorgunluğu ve son dakika sakatlık raporları baremleri doğrudan değiştirir.',
      predictedScore: `${estHomePts}-${estAwayPts}`,
      topScores,
      scoreMatrix: [],
      marketTable,
      homeWinProb: Math.round(homeWinProb * 100),
      drawProb: 0,
      awayWinProb: Math.round(awayWinProb * 100),
      bestPick,
      alternativePicks,
      riskLevel: bestPick.probability >= 64 ? 'Düşük' : 'Orta',
      dataQuality: home.record && away.record ? 'Pro' : 'Standart',
      spotlightScore,
    },
  };
}

export function calculateCustomValue(
  modelProbPct: number,
  customOdds: number
): CustomValueResult {
  const prob = clamp(modelProbPct / 100, 0.01, 0.99);
  const safeOdds = Math.max(1.01, Math.round(customOdds * 100) / 100);
  const fairOdds = Math.round((1 / prob) * 100) / 100;
  const impliedProb = Math.round((1 / safeOdds) * 1000) / 10;
  const valueEdgePct = Math.round((prob * safeOdds - 1) * 1000) / 10;

  const b = safeOdds - 1;
  const fullKelly = b > 0 ? (prob * safeOdds - 1) / b : 0;
  // Quarter Kelly percentage of bankroll
  const kellyPct =
    fullKelly > 0 ? Math.round(clamp(fullKelly * 0.25 * 100, 0.1, 25) * 10) / 10 : 0;
  const kellyUnit = computeKellyUnit(prob, safeOdds);

  let verdict: CustomValueResult['verdict'] = 'Değersiz (Pas Geç)';
  if (valueEdgePct >= 6) verdict = 'Güçlü Değer';
  else if (valueEdgePct >= 1.5) verdict = 'Pozitif Değer';
  else if (valueEdgePct >= -4) verdict = 'Adil Oran';

  return {
    customOdds: safeOdds,
    fairOdds,
    modelProb: Math.round(prob * 1000) / 10,
    impliedProb,
    valueEdgePct,
    kellyPct,
    kellyUnit,
    verdict,
  };
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashCouponSeed(selections: CouponSelection[], stake: number): number {
  let h = 2166136261 ^ Math.round(stake * 100);
  for (const s of selections) {
    const str = `${s.matchId}|${s.market}|${s.odds}|${s.probability}`;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  return h >>> 0;
}

function computeSystemBreakdown(
  selections: CouponSelection[],
  stake: number
): SystemBetBreakdown | null {
  const n = selections.length;
  if (n < 3) return null;

  const comboCount = n;
  const stakePerCombo = Math.round((stake / comboCount) * 100) / 100;
  const probs = selections.map((s) => clamp(s.probability / 100, 0.01, 0.99));

  // Each combo k omits leg k
  const comboOdds: number[] = [];
  for (let omit = 0; omit < n; omit++) {
    let prod = 1;
    for (let i = 0; i < n; i++) {
      if (i !== omit) prod *= selections[i].odds;
    }
    comboOdds.push(prod);
  }

  const singleHitReturns = comboOdds.map((o) => o * stakePerCombo);
  const minReturnIfOneMisses =
    Math.round(Math.min(...singleHitReturns) * 100) / 100;
  const maxReturnIfAllHit =
    Math.round(singleHitReturns.reduce((acc, v) => acc + v, 0) * 100) / 100;

  // Exact probability that all N hit OR exactly N-1 hit
  const pAll = probs.reduce((acc, p) => acc * p, 1);
  let pExactlyOneMisses = 0;
  for (let miss = 0; miss < n; miss++) {
    let pCase = 1 - probs[miss];
    for (let i = 0; i < n; i++) {
      if (i !== miss) pCase *= probs[i];
    }
    pExactlyOneMisses += pCase;
  }

  const probAtLeastNMinus1 =
    Math.round(clamp((pAll + pExactlyOneMisses) * 100, 0, 100) * 10) / 10;

  return {
    systemLabel: `Sistem ${n - 1}/${n}`,
    comboCount,
    stakePerCombo,
    minReturnIfOneMisses,
    maxReturnIfAllHit,
    probAtLeastNMinus1,
  };
}

function runCouponMonteCarlo(
  selections: CouponSelection[],
  stake: number,
  potentialPayout: number
): CouponSimulationResult {
  const iterations = 10000;
  const probs = selections.map((s) => clamp(s.probability / 100, 0.01, 0.99));
  const rng = createMulberry32(hashCouponSeed(selections, stake));

  let hitCount = 0;
  for (let iter = 0; iter < iterations; iter++) {
    let allHit = true;
    for (let i = 0; i < probs.length; i++) {
      if (rng() >= probs[i]) {
        allHit = false;
        break;
      }
    }
    if (allHit) hitCount++;
  }

  const exactProb = probs.reduce((acc, p) => acc * p, 1);
  const mcRatio = hitCount / iterations;
  // For rare jackpot coupons (<1%), use exact analytical probability so Monte Carlo sampling never shows 0.0%
  const effectiveRatio = exactProb < 0.01 ? exactProb : mcRatio;
  const hitProbability =
    effectiveRatio >= 0.01
      ? Math.round(effectiveRatio * 1000) / 10
      : Math.max(0.01, Math.round(effectiveRatio * 10000) / 100);
  const expectedReturn = effectiveRatio * potentialPayout;
  const expectedValueTL = Math.round((expectedReturn - stake) * 100) / 100;
  const expectedRoiPct =
    stake > 0 ? Math.round(((expectedReturn - stake) / stake) * 1000) / 10 : 0;

  return {
    iterations,
    hitProbability,
    expectedValueTL,
    expectedRoiPct,
    systemBreakdown: computeSystemBreakdown(selections, stake),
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
      riskLabel: 'Sağlam',
      verdict: 'Kuponuna maç eklediğinde risk skoru ve Monte Carlo simülasyonu otomatik hesaplanır.',
      weakestLink: null,
      suggestions: [],
      simulation: {
        iterations: 10000,
        hitProbability: 0,
        expectedValueTL: 0,
        expectedRoiPct: 0,
        systemBreakdown: null,
      },
      whatsappText: '',
    };
  }

  const totalOdds =
    Math.round(selections.reduce((acc, s) => acc * s.odds, 1) * 100) / 100;
  const potentialPayout = Math.round(totalOdds * stake * 100) / 100;

  const combinedProbRaw = selections.reduce(
    (acc, s) => acc * clamp(s.probability / 100, 0.01, 0.99),
    1
  );
  const combinedProbability = Math.round(combinedProbRaw * 1000) / 10;

  const riskScore = Math.round(
    clamp(100 - combinedProbability * 1.15 + selections.length * 4, 12, 98)
  );

  let riskLabel: CouponAnalysisResult['riskLabel'] = 'Dengeli';
  if (riskScore < 38) riskLabel = 'Sağlam';
  else if (riskScore < 62) riskLabel = 'Dengeli';
  else if (riskScore < 80) riskLabel = 'Riskli';
  else riskLabel = 'Sürpriz';

  const sortedByRisk = [...selections].sort((a, b) => a.probability - b.probability);
  const weakest = sortedByRisk[0];

  const simulation = runCouponMonteCarlo(selections, stake, potentialPayout);

  const suggestions: string[] = [];
  if (selections.length >= 5) {
    suggestions.push(
      `Kuponda ${selections.length} seçim var. Kombine büyüdükçe tek maçtan kırılma olasılığı hızla yükselir; iki ayrı kupona bölmek varyansı düşürür.`
    );
  }
  if (weakest && weakest.probability < 50) {
    suggestions.push(
      `${weakest.matchName} (${weakest.market}) %${weakest.probability} olasılıkla en kırılgan halka. Çifte şansa çekmek veya ayrı kupona almak isabet oranını artırır.`
    );
  }
  if (simulation.systemBreakdown && simulation.hitProbability < 30) {
    suggestions.push(
      `${simulation.systemBreakdown.systemLabel} kurgusu tek hata toleransıyla olasılığı %${simulation.hitProbability} seviyesinden %${simulation.systemBreakdown.probAtLeastNMinus1} seviyesine taşır.`
    );
  }
  if (totalOdds >= 2.2 && totalOdds <= 5.5 && selections.length <= 3) {
    suggestions.push(
      'Maç sayısı ve toplam oran dengesi rasyonel aralıkta. Kasa yönetimine uygun disiplinli bir kurgu.'
    );
  }
  if (suggestions.length === 0) {
    suggestions.push(
      'Kupon profili dengeli görünüyor. Başlama saatinden 45 dakika önce resmi ilk 11 listelerini kontrol et.'
    );
  }

  const verdict =
    riskLabel === 'Sağlam'
      ? `Yüksek isabet olasılığı (%${combinedProbability}). Gereksiz risk barındırmayan temiz kombine kurgusu.`
      : riskLabel === 'Dengeli'
      ? `${totalOdds.toFixed(2)} toplam oran için ölçülü risk profili. Kuponun kaderini belirleyecek kritik eşik: ${weakest.matchName}.`
      : riskLabel === 'Riskli'
      ? `Toplam oran (${totalOdds.toFixed(2)}) cazip ancak ${weakest.matchName} (%${weakest.probability}) kırılma riski taşıyor; düşük birimle değerlendir.`
      : `Yüksek varyanslı sürpriz kurgusu (${totalOdds.toFixed(2)} oran, %${combinedProbability} olasılık). Sembolik misli ile sınırlı tutulmalı.`;

  const sysLine = simulation.systemBreakdown
    ? `Sistem Opsiyonu: ${simulation.systemBreakdown.systemLabel} (%${simulation.systemBreakdown.probAtLeastNMinus1} ihtimal, 1 hata min. ${simulation.systemBreakdown.minReturnIfOneMisses.toLocaleString('tr-TR')} TL)`
    : null;

  const lines = [
    `*KUPON AI | ANALİZLİ KUPON* [${riskLabel}]`,
    `--------------------------------`,
    ...selections.map(
      (s, i) =>
        `${i + 1}. [${s.countryCode}] *${s.matchName}*\n   Tercih: ${s.market} | Oran: *${s.odds.toFixed(2)}* | Model: %${s.probability}`
    ),
    `--------------------------------`,
    `Toplam Oran: *${totalOdds.toFixed(2)}*`,
    `Misli: *${stake.toLocaleString('tr-TR')} TL* | Potansiyel Kazanç: *${potentialPayout.toLocaleString('tr-TR')} TL*`,
    `Simülasyon (10.000 tur): %${simulation.hitProbability} isabet | EV: ${simulation.expectedValueTL >= 0 ? '+' : ''}${simulation.expectedValueTL.toLocaleString('tr-TR')} TL (${simulation.expectedRoiPct >= 0 ? '+' : ''}%${simulation.expectedRoiPct} ROI)`,
    ...(sysLine ? [sysLine] : []),
    `En Kritik Halka: ${weakest.matchName} (${weakest.market} - %${weakest.probability})`,
    `Not: ${verdict}`,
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
          probability: weakest.probability,
          reason: `Kupon içindeki en düşük model olasılığına (%${weakest.probability}) sahip seçim.`,
        }
      : null,
    suggestions,
    simulation,
    whatsappText: lines.join('\n'),
  };
}
