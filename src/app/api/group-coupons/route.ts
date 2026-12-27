import { NextRequest, NextResponse } from 'next/server';
import { SavedCoupon } from '@/lib/types';

function getSupabaseConfig() {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ''), key };
}

function supabaseHeaders(key: string) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };
}

export async function GET() {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json({ cloudEnabled: false, coupons: [] });
  }

  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/group_coupons?select=*&order=created_at.desc&limit=100`,
      {
        headers: supabaseHeaders(cfg.key),
        cache: 'no-store',
      }
    );
    if (!res.ok) {
      return NextResponse.json({
        cloudEnabled: true,
        coupons: [],
        warning: 'Supabase tablosu (group_coupons) henüz oluşturulmamış olabilir.',
      });
    }
    const rows = await res.json();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const coupons: SavedCoupon[] = (Array.isArray(rows) ? rows : []).map((r: any) => ({
      id: String(r.id),
      name: String(r.name ?? 'Kupon'),
      author: String(r.author ?? 'Anonim'),
      createdAt: String(r.created_at ?? new Date().toISOString()),
      stake: Number(r.stake ?? 100),
      totalOdds: Number(r.total_odds ?? 1),
      selections: Array.isArray(r.selections) ? r.selections : [],
      status:
        r.status === 'tuttu' || r.status === 'yattı' ? r.status : 'bekliyor',
    }));

    return NextResponse.json({ cloudEnabled: true, coupons });
  } catch {
    return NextResponse.json({ cloudEnabled: false, coupons: [] });
  }
}

export async function POST(req: NextRequest) {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json({ cloudEnabled: false });
  }

  try {
    const coupon = (await req.json()) as SavedCoupon;
    const res = await fetch(`${cfg.url}/rest/v1/group_coupons`, {
      method: 'POST',
      headers: supabaseHeaders(cfg.key),
      body: JSON.stringify({
        id: coupon.id,
        name: coupon.name,
        author: coupon.author,
        created_at: coupon.createdAt,
        stake: coupon.stake,
        total_odds: coupon.totalOdds,
        selections: coupon.selections,
        status: coupon.status,
      }),
    });
    return NextResponse.json({ cloudEnabled: true, ok: res.ok });
  } catch {
    return NextResponse.json({ cloudEnabled: true, ok: false }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const cfg = getSupabaseConfig();
  if (!cfg) return NextResponse.json({ cloudEnabled: false });

  try {
    const { id, status } = (await req.json()) as {
      id: string;
      status: SavedCoupon['status'];
    };
    const res = await fetch(
      `${cfg.url}/rest/v1/group_coupons?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: supabaseHeaders(cfg.key),
        body: JSON.stringify({ status }),
      }
    );
    return NextResponse.json({ cloudEnabled: true, ok: res.ok });
  } catch {
    return NextResponse.json({ cloudEnabled: true, ok: false }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const cfg = getSupabaseConfig();
  if (!cfg) return NextResponse.json({ cloudEnabled: false });

  try {
    const { id } = (await req.json()) as { id: string };
    const res = await fetch(
      `${cfg.url}/rest/v1/group_coupons?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: supabaseHeaders(cfg.key),
      }
    );
    return NextResponse.json({ cloudEnabled: true, ok: res.ok });
  } catch {
    return NextResponse.json({ cloudEnabled: true, ok: false }, { status: 500 });
  }
}
