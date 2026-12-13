import type { TFunction } from 'i18next';

import { useNow } from '@/lib/useNow';
import { HOLD_MINUTES, useBooking } from '@/stores/booking';

/** Seconds left on the current hold, ticking every second; null when there is no hold. */
export function useHoldSeconds(): number | null {
  const expiresAt = useBooking((s) => s.hold?.expiresAt ?? null);
  const now = useNow(1000, expiresAt !== null);
  if (expiresAt === null) return null;
  // `now` may be up to a tick old right after a hold is placed: clamp so it never reads above 10:00.
  return Math.min(HOLD_MINUTES * 60, Math.max(0, Math.ceil((expiresAt - now.getTime()) / 1000)));
}

/** "Sat, 12 Dec" (Tamil weekday + month in Tamil). */
export function shortDate(d: Date, t: TFunction, ta: boolean): string {
  const month = d.toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { month: 'short' });
  return `${t(`sport.wd${d.getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6}`)}, ${d.getDate()} ${month}`;
}

/** "YYYY-MM-DD" → local midnight. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
