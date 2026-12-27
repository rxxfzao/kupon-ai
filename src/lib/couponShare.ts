import { CouponSelection } from './types';

export interface SharedCouponPayload {
  s: CouponSelection[];
  k: number; // stake
  sys?: boolean; // system enabled
  a?: string; // author
  n?: string; // coupon name
}

export function encodeCouponToUrl(
  selections: CouponSelection[],
  stake: number,
  systemEnabled: boolean,
  author?: string,
  name?: string
): string {
  const payload: SharedCouponPayload = {
    s: selections,
    k: stake,
    ...(systemEnabled ? { sys: true } : {}),
    ...(author?.trim() ? { a: author.trim() } : {}),
    ...(name?.trim() ? { n: name.trim() } : {}),
  };

  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64Url = btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const origin =
    typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/?kupon=${base64Url}`;
}

export function decodeCouponFromParam(
  param: string
): SharedCouponPayload | null {
  try {
    if (!param || param.length > 16000) return null;
    const base64 = param.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<SharedCouponPayload>;

    if (!Array.isArray(parsed.s) || parsed.s.length === 0) return null;

    const validSelections: CouponSelection[] = parsed.s
      .filter(
        (item): item is CouponSelection =>
          Boolean(
            item &&
              typeof item.matchId === 'string' &&
              typeof item.matchName === 'string' &&
              typeof item.market === 'string' &&
              typeof item.odds === 'number'
          )
      )
      .slice(0, 15);

    if (validSelections.length === 0) return null;

    return {
      s: validSelections,
      k: typeof parsed.k === 'number' && parsed.k >= 10 ? parsed.k : 100,
      sys: Boolean(parsed.sys),
      a: typeof parsed.a === 'string' ? parsed.a.slice(0, 40) : undefined,
      n: typeof parsed.n === 'string' ? parsed.n.slice(0, 60) : undefined,
    };
  } catch {
    return null;
  }
}
