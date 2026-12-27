import { NextRequest, NextResponse } from 'next/server';
import { fetchMatchDeepReport } from '@/lib/espn';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      espnSport,
      espnSlug,
      espnEventId,
      homeTeamId,
      awayTeamId,
      homeName,
      awayName,
      homeSeasonPpg,
      awaySeasonPpg,
      matchDate,
      baseHomeXg,
      baseAwayXg,
      baseHomeWinProb,
      baseDrawProb,
      baseAwayWinProb,
    } = body;

    if (!espnSport || !espnSlug || !espnEventId) {
      return NextResponse.json(
        { error: 'Eksik maç bilgisi (demo maçlarda derin rapor kapalıdır).' },
        { status: 400 }
      );
    }

    const report = await fetchMatchDeepReport({
      espnSport,
      espnSlug,
      espnEventId,
      homeTeamId: String(homeTeamId ?? ''),
      awayTeamId: String(awayTeamId ?? ''),
      homeName: String(homeName ?? 'Ev Sahibi'),
      awayName: String(awayName ?? 'Deplasman'),
      homeSeasonPpg:
        typeof homeSeasonPpg === 'number' ? homeSeasonPpg : undefined,
      awaySeasonPpg:
        typeof awaySeasonPpg === 'number' ? awaySeasonPpg : undefined,
      matchDate: typeof matchDate === 'string' ? matchDate : undefined,
      baseHomeXg: typeof baseHomeXg === 'number' ? baseHomeXg : undefined,
      baseAwayXg: typeof baseAwayXg === 'number' ? baseAwayXg : undefined,
      baseHomeWinProb:
        typeof baseHomeWinProb === 'number' ? baseHomeWinProb : undefined,
      baseDrawProb: typeof baseDrawProb === 'number' ? baseDrawProb : undefined,
      baseAwayWinProb:
        typeof baseAwayWinProb === 'number' ? baseAwayWinProb : undefined,
    });

    return NextResponse.json(report);
  } catch {
    return NextResponse.json(
      { error: 'Derin maç raporu alınamadı.' },
      { status: 500 }
    );
  }
}
