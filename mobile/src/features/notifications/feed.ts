/**
 * The in-app notification list (screen 36), derived from the player's bookings.
 * TODO(backend): read the `notifications` table, written by the Edge Functions and pg_cron (§9).
 */
import type { Booking } from '@/stores/bookings';
import { slotStart } from '../booking/cancellation.ts';

export type FeedKind = 'confirmed' | 'reminder' | 'refundStarted' | 'refundCredited' | 'rate' | 'offer' | 'venueCancelled' | 'ticketReply';
export type FeedCategory = 'bookings' | 'payments' | 'offers';

export type FeedItem = {
  id: string;
  kind: FeedKind;
  category: FeedCategory;
  /** ms since epoch. */
  at: number;
  bookingId?: string;
  ticketCode?: string;
};

export type AlertSettings = { reminders: boolean; refunds: boolean; offers: boolean };

export type FeedNotice = { id: number; kind: 'booking_cancelled' | 'ticket_reply'; bookingCode: string | null; ticketCode: string | null; at: number };

export function buildFeed(bookings: Booking[], now: Date, alerts: AlertSettings, notices: FeedNotice[] = []): FeedItem[] {
  const items: FeedItem[] = [];
  const t = now.getTime();
  const push = (kind: FeedKind, category: FeedCategory, at: number, b: Booking) => {
    if (at <= t) items.push({ id: `${kind}:${b.id}`, kind, category, at, bookingId: b.id });
  };

  for (const b of bookings) {
    push('confirmed', 'bookings', b.createdAt, b);
    if (b.refund) {
      if (alerts.refunds) {
        push('refundStarted', 'payments', b.refund.cancelledAt, b);
        push('refundCredited', 'payments', b.refund.expectedBy, b);
      }
      continue;
    }
    const start = slotStart(b.date, b.startHour).getTime();
    const end = slotStart(b.date, b.startHour + b.hours).getTime();
    // A reminder for a game booked after the reminder time would be noise.
    if (alerts.reminders && b.createdAt <= start - 3_600_000 && t < end) push('reminder', 'bookings', start - 3_600_000, b);
    if (!b.rating) push('rate', 'bookings', end, b);
  }

  // Things the venue's team did: always shown, whatever the reminder settings.
  for (const n of notices) {
    if (n.kind === 'booking_cancelled' && n.bookingCode) items.push({ id: `venue:${n.bookingCode}`, kind: 'venueCancelled', category: 'bookings', at: n.at, bookingId: n.bookingCode });
    if (n.kind === 'ticket_reply' && n.ticketCode) items.push({ id: `ticket:${n.id}`, kind: 'ticketReply', category: 'bookings', at: n.at, ticketCode: n.ticketCode });
  }

  // The offer is dated by the first booking so it doesn't jump to the top every time the list is built.
  if (alerts.offers && bookings.length > 0) {
    items.push({ id: 'offer:PLAY10', kind: 'offer', category: 'offers', at: Math.min(...bookings.map((b) => b.createdAt)) });
  }
  return items.sort((a, b) => b.at - a.at);
}
