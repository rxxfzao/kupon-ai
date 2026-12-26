import { NextResponse } from 'next/server';
import { fetchAllMatches } from '@/lib/espn';

export async function GET() {
  const data = await fetchAllMatches();
  return NextResponse.json(data);
}
