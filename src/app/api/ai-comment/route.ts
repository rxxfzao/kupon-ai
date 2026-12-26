import { NextRequest, NextResponse } from 'next/server';
import { CouponSelection, DeepMatchReport, Match } from '@/lib/types';

interface RequestBody {
  mode: 'match' | 'coupon';
  match?: Match;
  deepReport?: DeepMatchReport | null;
  selections?: CouponSelection[];
  stake?: number;
  apiKey?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as RequestBody;
    const key = body.apiKey?.trim() || process.env.GEMINI_API_KEY?.trim();

    if (!key) {
      return NextResponse.json({
        engine: 'built-in',
        comment: buildLocalProComment(body),
      });
    }

    const prompt = buildPrompt(body);
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.55,
            maxOutputTokens: 700,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      return NextResponse.json({
        engine: 'built-in-fallback',
        warning:
          'Gemini API anahtarı geçersiz veya kota dolu, dahili Pro İstatistik Motoru kullanıldı.',
        comment: buildLocalProComment(body),
      });
    }

    const data = await geminiRes.json();
    const text =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ??
      buildLocalProComment(body);

    return NextResponse.json({
      engine: 'gemini-2.5-flash',
      comment: text.trim(),
    });
  } catch {
    return NextResponse.json(
      { error: 'Analiz oluşturulurken bir hata oluştu.' },
      { status: 500 }
    );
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
- ${m.homeTeam.name}: ${hs.rank}. sıra, ${hs.points}p (${hs.wins}G ${hs.draws}B ${hs.losses}M), Maç başı ${hs.goalsForPerGame.toFixed(2)} gol atıp ${hs.goalsAgainstPerGame.toFixed(2)} gol yiyor (AV: ${hs.goalDiff}).
- ${m.awayTeam.name}: ${as.rank}. sıra, ${as.points}p (${as.wins}G ${as.draws}B ${as.losses}M), Maç başı ${as.goalsForPerGame.toFixed(2)} gol atıp ${as.goalsAgainstPerGame.toFixed(2)} gol yiyor (AV: ${as.goalDiff}).`
        : `Takım Dereceleri: ${m.homeTeam.name} (${m.homeTeam.record || 'N/A'}) vs ${m.awayTeam.name} (${m.awayTeam.record || 'N/A'})`;

    const recentBlock = dr
      ? `Son 5 Maç Gerçek Verisi:
- ${m.homeTeam.shortName}: Ort. ${dr.homeRecent.avgGoalsFor} at / ${dr.homeRecent.avgGoalsAgainst} ye | 2.5 Üst: %${dr.homeRecent.over25Rate} | KG Var: %${dr.homeRecent.bttsRate} | Trend: ${dr.homeRecent.trend}
- ${m.awayTeam.shortName}: Ort. ${dr.awayRecent.avgGoalsFor} at / ${dr.awayRecent.avgGoalsAgainst} ye | 2.5 Üst: %${dr.awayRecent.over25Rate} | KG Var: %${dr.awayRecent.bttsRate} | Trend: ${dr.awayRecent.trend}
- H2H: ${dr.h2hSummary}${dr.h2hAvgGoals ? ` (Ort. ${dr.h2hAvgGoals} gol, 2.5 Üst %${dr.h2hOver25Rate})` : ''}
- Keskin Sinyaller: ${dr.sharpAlerts.join(' | ') || 'Yok'}`
      : '';

    return `Sen profesyonel bir bahis analisti ve futbol veri uzmanısın (sharp bettor mantığıyla konuşursun).
ASLA yüzeysel klişeler ("ev sahibi taraftar desteğiyle kazanır" gibi boş laflar) yazma. Sadece aşağıdaki GERÇEK SAYILARA dayanarak derin, keskin ve rasyonel bir Türkçe maç raporu yaz. Hayali sakatlık/haber uydurma. "Kesin tutar" deme.

MAÇ: ${m.homeTeam.name} vs ${m.awayTeam.name} (${m.leagueName})
${standingsBlock}
Dixon-Coles Modeli: xG ${m.analysis.expectedHomeGoals ?? '-'} - ${m.analysis.expectedAwayGoals ?? '-'} | MS1 %${m.analysis.homeWinProb}, X %${m.analysis.drawProb}, MS2 %${m.analysis.awayWinProb} | 2.5 Üst %${m.analysis.over25Prob ?? '-'} | KG Var %${m.analysis.bttsProb ?? '-'}
En Olası Skorlar: ${m.analysis.topScores.map((s) => `${s.score} (%${s.probability})`).join(', ')}
Modelin En İyi Tercihi: ${m.analysis.bestPick.market} (Oran: ${m.analysis.bestPick.odds}, Kelly: ${m.analysis.bestPick.kellyUnit}/10)
${recentBlock}

Şu 4 başlıkta toplam 160-200 kelime yaz:
1) Veri & Tempo Okuması (sayılarla destekle)
2) Ana Tercih & Değer Analizi (neden bu market, kaç birim/10?)
3) Alternatif / Yüksek Oran Fırsatı
4) Maçı Bozabilecek Senaryo (Risk)`;
  }

  const selections = body.selections ?? [];
  const totalOdds = selections.reduce((acc, s) => acc * s.odds, 1).toFixed(2);
  const list = selections
    .map(
      (s) =>
        `- ${s.matchName} (${s.leagueName}): ${s.market} | Oran: ${s.odds} | Model Olasılık: %${s.probability}`
    )
    .join('\n');

  return `Sen profesyonel bir İddaa/risk analistisin. Arkadaş grubunun aşağıdaki kombine kuponunu acımasızca dürüst ve net biçimde değerlendir (en fazla 140 kelime):
1) Kuponun gerçekçi tutma şansı & oran/risk dengesi.
2) "Bu kuponu hangi maç yatırır?" — tek bir maçı ve nedenini açıkça söyle.
3) Kuponu daha profesyonel hale getirmek için 1 somut değişiklik öner.

Toplam Oran: ${totalOdds} | Misli: ${body.stake ?? 100} TL
Maçlar:
${list}`;
}

function buildLocalProComment(body: RequestBody): string {
  if (body.mode === 'match' && body.match) {
    const m = body.match;
    const dr = body.deepReport;
    const topScoreStr = m.analysis.topScores
      .slice(0, 3)
      .map((s) => `${s.score} (%${s.probability})`)
      .join(', ');

    const lines = [
      `1) Veri & Tempo Okuması`,
      `${m.analysis.tacticalNote} ${m.analysis.motivationNote}`,
      ...(dr?.proVerdict ?? []),
      ``,
      `2) Ana Tercih: ${m.analysis.bestPick.market} (${m.analysis.bestPick.odds.toFixed(2)}) — Güven: ${m.analysis.bestPick.kellyUnit}/10 Birim`,
      `${m.analysis.bestPick.reason} En olası skor senaryoları: ${topScoreStr}.`,
      ``,
      `3) Alternatif Tercih`,
      m.analysis.alternativePicks[0]
        ? `${m.analysis.alternativePicks[0].market} (${m.analysis.alternativePicks[0].odds.toFixed(2)}, %${m.analysis.alternativePicks[0].probability} olasılık).`
        : `Ek alternatif öneri bulunmuyor.`,
      ``,
      `4) Risk Notu`,
      m.analysis.riskWarning,
    ];
    return lines.join('\n');
  }

  const selections = body.selections ?? [];
  if (!selections.length) return 'Kupon boş görünüyor, önce maç ekle.';
  const sorted = [...selections].sort((a, b) => a.probability - b.probability);
  const weakest = sorted[0];
  const totalOdds = selections.reduce((a, b) => a * b.odds, 1).toFixed(2);

  return `Kupon Değerlendirmesi (${totalOdds} Oran)\n• En kritik halka: ${weakest.matchName} (${weakest.market}) — model olasılığı %${weakest.probability}.\n• Tavsiye: Bu maçı çifte şansa çekmek veya ayrı sürpriz kupona almak kombine tutma ihtimalini ciddi oranda artırır.`;
}
