import type { Language } from '@/lib/profile';
import type { Booking } from '@/stores/bookings';

import { shortDate } from './dates';
import { formatHour, slotRange } from './format';
import { parseDateKey } from './booking/useHold';
import { getVenue } from './venues/catalog';

type T = (key: string, vars?: Record<string, string | number>) => string;

/** "Badminton · Court 2" */
export function bookingTitle(b: Pick<Booking, 'sport' | 'court'>, t: T): string {
  return `${t(`sports.${b.sport}`)} · ${t(`venueDetail.unit_${b.sport}`, { n: b.court + 1 })}`;
}

/** "Thu, 17 Dec · 6 – 8 PM" */
export function bookingWhen(b: Pick<Booking, 'date' | 'startHour' | 'hours'>, t: T, lang: Language): string {
  return `${shortDate(parseDateKey(b.date), t, lang)} · ${slotRange(b.startHour, b.hours)}`;
}

/** "Thu, 17 Dec 2026" */
export function longDate(d: Date, t: T, lang: Language): string {
  return `${shortDate(d, t, lang)} ${d.getFullYear()}`;
}

export function venueName(venueId: string, lang: Language): string {
  const v = getVenue(venueId);
  return v ? (lang === 'ta' ? v.nameTa : v.nameEn) : venueId;
}

/** "5:50 PM": players arrive 10 minutes early (§8.3). */
export function arriveBy(startHour: number): string {
  const h = startHour - 1;
  return formatHour(h).replace(/(\d+)/, '$1:50');
}

/** "In 3 days" / "Today" / "Tomorrow" for upcoming bookings. */
export function dueLabel(date: string, now: Date, t: T): string {
  const start = parseDateKey(date);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((start.getTime() - today.getTime()) / 86_400_000);
  if (days <= 0) return t('sport.today');
  if (days === 1) return t('sport.tomorrow');
  return t('web.bookings.inDays', { count: days });
}

/** "98765 43210" → "98••• ••210" (customer mobile on tickets, §8.3). */
export function maskMobile(e164: string | null | undefined): string {
  const d = (e164 ?? '').replace(/\D/g, '').slice(-10);
  if (d.length !== 10) return '';
  return `+91 ${d.slice(0, 2)}••• ••${d.slice(7)}`;
}

/** An .ics file for "Add to calendar". */
export function calendarFile(b: Booking, title: string, location: string): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const [y, m, d] = b.date.split('-');
  const stamp = (h: number) => `${y}${m}${d}T${pad(h)}0000`;
  const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PlayArena//Web//EN',
    'BEGIN:VEVENT',
    `UID:${b.id}@playarena`,
    `DTSTART;TZID=Asia/Kolkata:${stamp(b.startHour)}`,
    `DTEND;TZID=Asia/Kolkata:${stamp(b.startHour + b.hours)}`,
    `SUMMARY:${esc(title)}`,
    `LOCATION:${esc(location)}`,
    `DESCRIPTION:${esc(`Booking ${b.id}. Arrive 10 minutes early and show your ticket at the desk.`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function download(filename: string, text: string, type = 'text/calendar') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
