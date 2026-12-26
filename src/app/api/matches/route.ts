import { NextResponse } from 'next/server';
import { fetchAllMatches } from '@/lib/espn';

export async function GET() {
  try {
    const data = await fetchAllMatches();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: 'Maç bülteni yüklenirken bir hata oluştu.' },
      { status: 500 }
    );
  }
}
