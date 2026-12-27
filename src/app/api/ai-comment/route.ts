import { NextRequest, NextResponse } from 'next/server';
import { analyzeCoupon } from '@/lib/analysis';
import {
  CouponSelection,
  DeepMatchReport,
  Match,
  StructuredAIComment,
} from '@/lib/types';

interface RequestBody {
  mode: 'match' | 'coupon';
  match?: Match;
  deepReport?: DeepMatchReport | null;
  selections?: CouponSelection[];
  stake?: number;
  apiKey?: string;
}

interface GeminiStructuredPayload {
  scenario: string;
  primaryPick: string;
  contrarianPick: string;
  trapWarning: string;
  verdictBadge: string;
}

function parseGeminiStructuredJson(rawText: string): GeminiStructuredPayload | null {
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as Partial<GeminiStructuredPayload>;
    if (
      typeof parsed?.scenario === 'string' &&
      parsed.scenario.trim().length > 0 &&
      typeof parsed?.primaryPick === 'string' &&
      parsed.primaryPick.trim().length > 0 &&
      typeof parsed?.contrarianPick === 'string' &&
      parsed.contrarianPick.trim().length > 0 &&
      typeof parsed?.trapWarning === 'string' &&
      parsed.trapWarning.trim().length > 0 &&
      typeof parsed?.verdictBadge === 'string' &&
      parsed.verdictBadge.trim().length > 0
    ) {
      return {
        scenario: parsed.scenario.trim(),
        primaryPick: parsed.primaryPick.trim(),
        contrarianPick: parsed.contrarianPick.trim(),
        trapWarning: parsed.trapWarning.trim(),
        verdictBadge: parsed.verdictBadge.trim(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as RequestBody;
    const key = body.apiKey?.trim() || process.env.GEMINI_API_KEY?.trim();

    if (!key) {
      const local = buildLocalStructuredComment(body, 'built-in');
      return NextResponse.json(local);
    }

    const prompt = buildPrompt(body);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    try {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.45,
              maxOutputTokens: 700,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!geminiRes.ok) {
        const fallback = buildLocalStructuredComment(
          body,
          'built-in-fallback',
          'Gemini API anahtarı geçersiz veya kota dolu; dahili KuponAI Pro İstatistik Motoru kullanıldı.'
        );
        return NextResponse.json(fallback);
      }

      const data = await geminiRes.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      const parsed = parseGeminiStructuredJson(rawText);

      if (!parsed) {
        const fallback = buildLocalStructuredComment(
          body,
          'built-in-fallback',
          'Gemini yanıtı yapısal formatta doğrulanamadı; dahili KuponAI Pro Motoru devreye alındı.'
        );
        return NextResponse.json(fallback);
      }

      const result: StructuredAIComment = {
        engine: 'gemini-2.5-flash',
        scenario: parsed.scenario,
        primaryPick: parsed.primaryPick,
        contrarianPick: parsed.contrarianPick,
        trapWarning: parsed.trapWarning,
        verdictBadge: parsed.verdictBadge,
      };
      return NextResponse.json(result);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    const fallback: StructuredAIComment = {
      engine: 'built-in-fallback',
      warning: 'Analiz isteği işlenirken beklenmeyen bir hata oluştu.',
      scenario: 'İstek verisi doğrulanamadığı için özet analiz oluşturulamadı.',
      primaryPick: 'Model tablosundaki en yüksek olasılıklı marketi inceleyin.',
      contrarianPick: 'Alternatif oran fırsatlarını maç detay ekranından kontrol edin.',
      trapWarning: 'Eksik veriyle yüksek misli pozisyon almayın.',
      verdictBadge: 'Veri Eksik',
    };
    return NextResponse.json(fallback, { status: 200 });
  }
}

function buildPrompt(body: RequestBody): string {
  if (body.mode === 'match' && body.match) {
    const m = body.match;
    const dr = body.deepReport;
    const hs = m.homeTeam.standing;
    const as = m.awayTeam.standing;

    const standingsBlock =
      hs && as
        ? `Lig Puan Durumu:
- ${m.homeTeam.name}: ${hs.rank}. sıra, ${hs.points}p (${hs.wins}G ${hs.draws}B ${hs.losses}M), ${hs.goalsForPerGame.toFixed(2)} at / ${hs.goalsAgainstPerGame.toFixed(2)} ye, Hücum Endeksi ${hs.attackIndex}, Savunma Endeksi ${hs.defenseIndex}.
- ${m.awayTeam.name}: ${as.rank}. sıra, ${as.points}p (${as.wins}G ${as.draws}B ${as.losses}M), ${as.goalsForPerGame.toFixed(2)} at / ${as.goalsAgainstPerGame.toFixed(2)} ye, Hücum Endeksi ${as.attackIndex}, Savunma Endeksi ${as.defenseIndex}.`
        : `Takım Dereceleri: ${m.homeTeam.name} (${m.homeTeam.record || 'N/A'}) vs ${m.awayTeam.name} (${m.awayTeam.record || 'N/A'})`;

    const recentBlock = dr
      ? `Son 5 Maç, Dinlenme, Sakatlık & H2H Verisi:
- ${m.homeTeam.shortName}: ${dr.homeRecent.avgGoalsFor} at / ${dr.homeRecent.avgGoalsAgainst} ye | 2.5 Üst %${dr.homeRecent.over25Rate} | KG Var %${dr.homeRecent.bttsRate} | Trend: ${dr.homeRecent.trend}${dr.homeRestDays !== undefined ? ` | Dinlenme: ${dr.homeRestDays} gün` : ''}
- ${m.awayTeam.shortName}: ${dr.awayRecent.avgGoalsFor} at / ${dr.awayRecent.avgGoalsAgainst} ye | 2.5 Üst %${dr.awayRecent.over25Rate} | KG Var %${dr.awayRecent.bttsRate} | Trend: ${dr.awayRecent.trend}${dr.awayRestDays !== undefined ? ` | Dinlenme: ${dr.awayRestDays} gün` : ''}
- H2H: ${dr.h2hSummary}${dr.h2hAvgGoals !== undefined ? ` (Ort. ${dr.h2hAvgGoals} gol, 2.5 Üst %${dr.h2hOver25Rate})` : ''}
- Canlı Sakatlık Listesi: ${dr.injuries && dr.injuries.length > 0 ? dr.injuries.slice(0, 6).map((i) => `${i.playerName} (${i.teamName}, ${i.status})`).join(', ') : 'Bildirilen kritik eksik yok'}
- Bayesian Kalibre Model: ${dr.calibrated ? `MS1 %${dr.calibrated.homeWinProb}, X %${dr.calibrated.drawProb}, MS2 %${dr.calibrated.awayWinProb}${dr.calibrated.over25Prob !== undefined ? `, 2.5Ü %${dr.calibrated.over25Prob}` : ''} | Önerilen: ${dr.calibrated.recommendedMarket}` : 'Yok'}
- Keskin Sinyaller: ${dr.sharpAlerts.join(' | ') || 'Yok'}`
      : '';

    return `Sen kantitatif bir spor bahis analistisin (sharp bettor yaklaşımı).
KESİN KURALLAR:
- Emoji kullanma. Klişe ifadeler ("taraftar desteği", "kesin tutar", "banko maç") kullanma.
- Yalnızca aşağıdaki gerçek sayılara dayanarak keskin, net ve sıfır gereksiz sözlü Türkçe analiz üret.
- Hayali sakatlık veya kadro haberi uydurma.
- SADECE geçerli JSON döndür, başka hiçbir metin ekleme.

MAÇ: ${m.homeTeam.name} vs ${m.awayTeam.name} (${m.leagueName})
${standingsBlock}
Dixon-Coles Modeli: xG ${m.analysis.expectedHomeGoals ?? '-'} - ${m.analysis.expectedAwayGoals ?? '-'} | MS1 %${m.analysis.homeWinProb}, X %${m.analysis.drawProb}, MS2 %${m.analysis.awayWinProb} | İY 0.5 Üst %${m.analysis.firstHalfOver05Prob ?? '-'} | 2.5 Üst %${m.analysis.over25Prob ?? '-'} | KG Var %${m.analysis.bttsProb ?? '-'}
En Olası Skorlar: ${m.analysis.topScores.map((s) => `${s.score} (%${s.probability})`).join(', ')}
Ana Model Tercihi: ${m.analysis.bestPick.market} (Oran: ${m.analysis.bestPick.odds}, Olasılık: %${m.analysis.bestPick.probability}, EV: ${m.analysis.bestPick.valueEdge}%, Kelly: ${m.analysis.bestPick.kellyUnit}/10)
Alternatifler: ${m.analysis.alternativePicks.map((p) => `${p.market} (${p.odds}, %${p.probability})`).join(' | ') || 'Yok'}
${recentBlock}

JSON şeması (tüm alanlar dolu ve Türkçe string):
{
  "scenario": "2-3 cümlelik maç tempo ve veri okuması",
  "primaryPick": "Ana market tercihi, oranı, Kelly birimi ve somut istatistiksel gerekçesi",
  "contrarianPick": "Yüksek oranlı veya alternatif değer pozisyonu ve kısa gerekçesi",
  "trapWarning": "Maçı veya ana tercihi bozabilecek en kritik istatistiksel risk/tuzak",
  "verdictBadge": "2-3 kelimelik net etiket (ör: 'Güçlü Değer', 'Yüksek Tempo', 'Dengeli Risk', 'Temkinli Yaklaşım')"
}`;
  }

  const selections = body.selections ?? [];
  const stake = typeof body.stake === 'number' && body.stake > 0 ? body.stake : 100;
  const analysis = analyzeCoupon(selections, stake);
  const list = selections
    .map(
      (s) =>
        `- ${s.matchName} (${s.leagueName}): ${s.market} | Oran: ${s.odds} | Model Olasılık: %${s.probability}`
    )
    .join('\n');

  return `Sen kantitatif bir risk ve kombine kupon analistisin.
KESİN KURALLAR:
- Emoji kullanma, klişe kullanma. Acımasızca dürüst, net ve sayısal konuş.
- SADECE geçerli JSON döndür, başka hiçbir metin ekleme.

KUPON VERİLERİ:
- Toplam Oran: ${analysis.totalOdds.toFixed(2)} | Misli: ${stake} TL | Potansiyel Kazanç: ${analysis.potentialPayout} TL
- Birleşik Olasılık: %${analysis.combinedProbability} | Monte Carlo İsabet: %${analysis.simulation.hitProbability} | Beklenen Değer (EV): ${analysis.simulation.expectedValueTL} TL (%${analysis.simulation.expectedRoiPct} ROI)
- Risk Etiketi: ${analysis.riskLabel} (${analysis.riskScore}/100)
${analysis.simulation.systemBreakdown ? `- Sistem Seçeneği: ${analysis.simulation.systemBreakdown.systemLabel} (%${analysis.simulation.systemBreakdown.probAtLeastNMinus1} ihtimal)` : ''}
Seçimler:
${list}

JSON şeması (tüm alanlar dolu ve Türkçe string):
{
  "scenario": "Kuponun genel olasılık, oran/risk dengesi ve EV değerlendirmesi (2-3 cümle)",
  "primaryPick": "Kuponun en sağlam taşıyıcı ayağı ve neden güvenilir olduğu",
  "contrarianPick": "Kuponu daha profesyonel hale getirecek 1 somut yapısal değişiklik (sistem, çifte şans veya çıkarma önerisi)",
  "trapWarning": "Bu kuponu yatırma ihtimali en yüksek tek maç ve net istatistiksel nedeni",
  "verdictBadge": "2-3 kelimelik net etiket (ör: 'Sağlam Kurgu', 'Dengeli Kombine', 'Yüksek Varyans', 'Sürpriz Kupon')"
}`;
}

function buildLocalStructuredComment(
  body: RequestBody,
  engine: string,
  warning?: string
): StructuredAIComment {
  if (body.mode === 'match' && body.match) {
    const m = body.match;
    const dr = body.deepReport;
    const hs = m.homeTeam.standing;
    const as = m.awayTeam.standing;
    const topScoreStr = m.analysis.topScores
      .slice(0, 3)
      .map((s) => `${s.score} (%${s.probability})`)
      .join(', ');

    const standingsSnippet =
      hs && as
        ? `${m.homeTeam.shortName} (Hücum ${hs.attackIndex} / Savunma ${hs.defenseIndex}) ile ${m.awayTeam.shortName} (Hücum ${as.attackIndex} / Savunma ${as.defenseIndex}) karşılaşıyor.`
        : `${m.homeTeam.shortName} (${m.homeTeam.record || 'N/A'}) ile ${m.awayTeam.shortName} (${m.awayTeam.record || 'N/A'}) eşleşiyor.`;

    const deepSnippet =
      dr && dr.proVerdict.length > 0 ? ` ${dr.proVerdict[0]}` : '';

    const scenario = `${standingsSnippet} ${m.analysis.tacticalNote} En olası skorlar: ${topScoreStr}.${deepSnippet}`;

    const best = m.analysis.bestPick;
    const primaryPick = `${best.market} (${best.odds.toFixed(2)} oran, %${best.probability} model olasılığı, ${best.kellyUnit}/10 birim). ${best.reason}`;

    const alt = m.analysis.alternativePicks[0];
    const contrarianPick = alt
      ? `Alternatif değer pozisyonu: ${alt.market} (${alt.odds.toFixed(2)} oran, %${alt.probability} olasılık, EV ${alt.valueEdge >= 0 ? '+' : ''}%${alt.valueEdge}). ${alt.reason}`
      : `İlk yarı gol projeksiyonu (%${m.analysis.firstHalfOver05Prob ?? 55}) üzerinden canlı oran takibi daha sağlıklı bir alternatif sunar.`;

    const alertRisk =
      dr && dr.sharpAlerts.length > 0 ? ` ${dr.sharpAlerts[0]}` : '';
    const trapWarning = `${m.analysis.riskWarning}${alertRisk}`;

    const verdictBadge =
      best.valueEdge >= 4
        ? 'Güçlü Değer'
        : best.probability >= 64
        ? 'Yüksek Güven'
        : m.analysis.riskLevel === 'Yüksek'
        ? 'Temkinli Yaklaşım'
        : 'Dengeli Analiz';

    return {
      engine,
      ...(warning ? { warning } : {}),
      scenario,
      primaryPick,
      contrarianPick,
      trapWarning,
      verdictBadge,
    };
  }

  const selections = body.selections ?? [];
  const stake = typeof body.stake === 'number' && body.stake > 0 ? body.stake : 100;

  if (!selections.length) {
    return {
      engine,
      ...(warning ? { warning } : {}),
      scenario: 'Kupon şu an boş. Bültenden en az bir maç seçildiğinde simülasyon ve risk analizi çalışır.',
      primaryPick: 'Henüz seçim yapılmadı.',
      contrarianPick: 'Kombine kurarken 2-3 yüksek olasılıklı maçla başlamak varyansı dengeler.',
      trapWarning: 'Düşük olasılıklı çoklu kombineler uzun vadede negatif getiri üretir.',
      verdictBadge: 'Kupon Boş',
    };
  }

  const analysis = analyzeCoupon(selections, stake);
  const byProbDesc = [...selections].sort((a, b) => b.probability - a.probability);
  const strongest = byProbDesc[0];
  const weakest = analysis.weakestLink;

  const scenario = `${selections.length} maçlık kombine toplam ${analysis.totalOdds.toFixed(2)} oran üretiyor. 10.000 turluk Monte Carlo simülasyonu %${analysis.simulation.hitProbability} isabet olasılığı ve ${analysis.simulation.expectedValueTL >= 0 ? '+' : ''}${analysis.simulation.expectedValueTL} TL beklenen değer (%${analysis.simulation.expectedRoiPct} ROI) hesapladı.`;

  const primaryPick = `Kuponun taşıyıcı ayağı: ${strongest.matchName} — ${strongest.market} (${strongest.odds.toFixed(2)} oran, %${strongest.probability} model olasılığı).`;

  const contrarianPick = analysis.simulation.systemBreakdown
    ? `Tek hata sigortası için ${analysis.simulation.systemBreakdown.systemLabel} tercih edilebilir; bu kurgu isabet ihtimalini %${analysis.simulation.systemBreakdown.probAtLeastNMinus1} seviyesine çıkarır ve 1 hata halinde en az ${analysis.simulation.systemBreakdown.minReturnIfOneMisses.toLocaleString('tr-TR')} TL dönüş sağlar.`
    : analysis.suggestions[0] ?? 'En riskli ayağı çifte şansa çekmek kuponun istatistiksel dayanıklılığını artırır.';

  const trapWarning = weakest
    ? `Kuponu bozma ihtimali en yüksek halka: ${weakest.matchName} (${weakest.market}, ${weakest.odds.toFixed(2)} oran). Model olasılığı yalnızca %${weakest.probability}.`
    : 'Maç öncesi resmi ilk 11 listelerini teyit etmeden kuponu onaylamayın.';

  const verdictBadge =
    analysis.riskLabel === 'Sağlam'
      ? 'Sağlam Kurgu'
      : analysis.riskLabel === 'Dengeli'
      ? 'Dengeli Kombine'
      : analysis.riskLabel === 'Riskli'
      ? 'Yüksek Varyans'
      : 'Sürpriz Kupon';

  return {
    engine,
    ...(warning ? { warning } : {}),
    scenario,
    primaryPick,
    contrarianPick,
    trapWarning,
    verdictBadge,
  };
}
