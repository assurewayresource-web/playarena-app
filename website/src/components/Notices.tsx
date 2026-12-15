'use client';

import { useEffect } from 'react';

import { useT } from '@/i18n';
import { bookingTitle, bookingWhen } from '@/lib/bookingText';
import { formatRupees } from '@/lib/booking/pricing';
import { useNow } from '@/lib/useNow';
import { bookingStart, useBookings } from '@/stores/bookings';
import { useNotifications, type Notice } from '@/stores/notifications';

import type { IconName } from './Icon';

export const NOTICE_ICONS: Record<string, IconName> = {
  confirmed: 'check',
  refundStarted: 'rupee',
  reminder: 'clock',
  welcomeOffer: 'tag',
  venueCancelled: 'alert',
  ticketReply: 'chat',
};

/**
 * Adds the notices the server would send: a reminder for games in the next 24 hours, and a one-time welcome offer.
 * TODO(backend): pg_cron reminder (§9) and offers from the admin's coupons.
 */
export function useNoticeFeed(uid: string | undefined) {
  const bookings = useBookings((s) => s.bookings);
  const push = useNotifications((s) => s.push);
  const now = useNow(5 * 60_000);
  useEffect(() => {
    if (!uid) return;
    push({ uid, kind: 'offer', key: 'welcomeOffer', vars: { code: 'PLAY10' }, ref: 'welcome-offer', href: '/search' });
    for (const b of bookings) {
      if (b.uid !== uid || b.status !== 'confirmed') continue;
      const ms = bookingStart(b).getTime() - now.getTime();
      if (ms > 0 && ms <= 24 * 3_600_000) push({ uid, kind: 'reminder', key: 'reminder', vars: { id: b.id }, ref: `reminder-${b.id}`, href: `/booking/${b.id}` });
    }
  }, [uid, bookings, now, push]);
}

/** Title and body in the current language; reminders read the booking so the date follows the language too. */
export function useNoticeText() {
  const { t, lang } = useT();
  const bookings = useBookings((s) => s.bookings);
  return (n: Notice) => {
    const vars: Record<string, string | number> = { ...n.vars };
    if (typeof vars.amount === 'number') vars.amount = formatRupees(vars.amount);
    const b = typeof vars.id === 'string' ? bookings.find((x) => x.id === vars.id) : undefined;
    if (b) {
      vars.title = bookingTitle(b, t);
      vars.when = bookingWhen(b, t, lang);
    }
    return { title: t(`web.notifications.items.${n.key}Title`, vars), body: t(`web.notifications.items.${n.key}Body`, vars) };
  };
}

/** "2 hours ago", "yesterday" in the page language. */
export function useRelativeTime() {
  const { lang } = useT();
  const now = useNow(60_000);
  const rtf = new Intl.RelativeTimeFormat(lang === 'ta' ? 'ta-IN' : 'en-IN', { numeric: 'auto' });
  return (at: number) => {
    const mins = Math.round((at - now.getTime()) / 60_000);
    if (Math.abs(mins) < 60) return rtf.format(Math.min(0, mins), 'minute');
    const hours = Math.round(mins / 60);
    if (Math.abs(hours) < 24) return rtf.format(hours, 'hour');
    return rtf.format(Math.round(hours / 24), 'day');
  };
}
