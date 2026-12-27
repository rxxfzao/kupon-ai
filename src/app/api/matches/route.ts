import { NextResponse } from 'next/server';
import { fetchAllMatches } from '@/lib/espn';

export const dynamic = 'force-dynamic';

export async function GET() {
  const data = await fetchAllMatches();
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    },
  });
}
