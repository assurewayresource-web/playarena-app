import type { TFunction } from 'i18next';
import { router, useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { useNow } from '@/lib/useNow';
import { RULES } from '@/features/rules/rules';
import { useBooking } from '@/stores/booking';

/** Seconds left on the current hold, ticking every second; null when there is no hold. */
export function useHoldSeconds(): number | null {
  const expiresAt = useBooking((s) => s.hold?.expiresAt ?? null);
  const now = useNow(1000, expiresAt !== null);
  if (expiresAt === null) return null;
  // `now` may be up to a tick old right after a hold is placed: clamp so it never reads above 10:00.
  return Math.min(RULES.holdMinutes * 60, Math.max(0, Math.ceil((expiresAt - now.getTime()) / 1000)));
}

/**
 * §5.2 step 9: an expired hold frees the slots. The screen in front says so and drops `screens` routes,
 * back to the slot picker. Screens underneath stay quiet.
 */
export function useHoldExpiry(holdSeconds: number | null, screens: number) {
  const { t } = useTranslation();
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused || holdSeconds !== 0) return;
    useBooking.getState().release();
    Alert.alert(t('book.holdExpiredTitle'), t('book.holdExpiredBody', { minutes: RULES.holdMinutes }), [
      { text: t('common.continue'), onPress: () => router.dismiss(screens) },
    ]);
  }, [focused, holdSeconds, screens, t]);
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
