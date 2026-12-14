import type { TFunction } from 'i18next';

import { getVenue } from '@/features/venues/catalog';
import { slotRange } from '@/lib/format';
import type { Booking } from '@/stores/bookings';
import { slotStart } from './cancellation';
import { parseDateKey, shortDate } from './useHold';

export type BookingStatus = 'upcoming' | 'completed' | 'cancelled';

export function bookingStatus(b: Booking, now: Date): BookingStatus {
  if (b.status === 'cancelled') return 'cancelled';
  return slotStart(b.date, b.startHour + b.hours) > now ? 'upcoming' : 'completed';
}

/** Calendar days from today: 0 = today. */
export function daysUntil(b: Booking, now: Date): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((parseDateKey(b.date).getTime() - today.getTime()) / 86_400_000);
}

export function inDaysLabel(days: number, t: TFunction): string {
  return days === 0 ? t('sport.today') : days === 1 ? t('sport.tomorrow') : t('home.inDays', { count: days });
}

/** "Sat, 12 Dec 2026" */
export function longDate(d: Date, t: TFunction, ta: boolean): string {
  return `${shortDate(d, t, ta)} ${d.getFullYear()}`;
}

/** The display strings every booking screen shares. */
export function describeBooking(b: Booking, t: TFunction, ta: boolean) {
  const venue = getVenue(b.venueId);
  const court = t(`venueDetail.unit_${b.sport}`, { n: b.court + 1 });
  const date = parseDateKey(b.date);
  return {
    venue,
    venueName: venue ? (ta ? venue.nameTa : venue.nameEn) : '',
    court,
    title: `${t(`sports.${b.sport}`)} · ${court}`,
    date: shortDate(date, t, ta),
    fullDate: longDate(date, t, ta),
    range: slotRange(b.startHour, b.hours),
  };
}
