import { useNow } from '@/lib/useNow';
import { RULES } from '@/lib/venues/rules';
import { useBooking } from '@/stores/booking';

/** Seconds left on the current hold, ticking every second; null when there is no hold. */
export function useHoldSeconds(): number | null {
  const expiresAt = useBooking((s) => s.hold?.expiresAt ?? null);
  const now = useNow(1000, expiresAt !== null);
  if (expiresAt === null) return null;
  // `now` may be up to a tick old right after a hold is placed: clamp so it never reads above 10:00.
  return Math.min(RULES.holdMinutes * 60, Math.max(0, Math.ceil((expiresAt - now.getTime()) / 1000)));
}

/** "YYYY-MM-DD" → local midnight. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
