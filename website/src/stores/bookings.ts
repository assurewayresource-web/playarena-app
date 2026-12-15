import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { addWorkingDays, REFUND_DAYS, type PayMethod } from '@/lib/booking/cancellation';
import { quote } from '@/lib/booking/pricing';
import type { SportCode } from '@/lib/profile';
import { dateKey } from '@/lib/venues/availability';
import { getVenue } from '@/lib/venues/catalog';

import { LIVE } from '@/lib/backend/config';
import { importDemoBookings } from '@/lib/backend/demo';
import type { BookingRow } from '@/lib/backend/types';

import { useNotifications } from './notifications';

export type BookedItem = { id: string; qty: number; /** ₹ each, excl. GST. */ price: number };

export type Refund = {
  /** RFD- + 6 uppercase alphanumerics (§6.1). */
  id: string;
  /** Paise. */
  amount: number;
  charge: number;
  chargePercent: number;
  initiatedAt: number;
  /** "YYYY-MM-DD". */
  expectedBy: string;
};

export type Rating = { stars: number; tags: string[]; comment: string; at: number };

export type Booking = {
  /** PA- + 5 digits (§6.1). */
  id: string;
  uid: string;
  venueId: string;
  sport: SportCode;
  court: number;
  date: string;
  startHour: number;
  hours: number;
  players: number;
  equipment: BookedItem[];
  /** ₹ per hour at the time of booking. */
  pricePerHour: number;
  /** Paise: court, equipment, GST, total before coupon, and what was paid. */
  courtTotal: number;
  equipmentTotal: number;
  gst: number;
  total: number;
  coupon: { code: string; discount: number } | null;
  paid: number;
  method: PayMethod;
  /** "karthik@okaxis", "•••• 4242" or the bank name. */
  methodLabel: string;
  paymentId: string;
  createdAt: number;
  /** Boxing under 18 (§6): guardian shown on the ticket. */
  guardian?: { name: string; mobile: string };
  /** Booking transfer (§6): the player shown on the ticket, if changed. */
  player?: { name: string; mobile: string };
  status: 'confirmed' | 'cancelled';
  cancelledAt?: number;
  cancelReason?: string;
  cancelledBy?: 'player' | 'venue';
  refund?: Refund;
  rating?: Rating;
  ratingSkipped?: boolean;
};

export type NewBooking = Omit<Booking, 'id' | 'status' | 'createdAt' | 'paymentId'>;

type BookingsState = {
  bookings: Booking[];
  /** Last booking number handed out. TODO(backend): a Postgres sequence. */
  seq: number;
  /** `id` is the code the database gave the booking; without one (test sign-ins) the browser numbers it. */
  add: (b: NewBooking, id?: string) => Booking;
  /** A booking made on the app (or another browser) for this player. */
  importBooking: (b: Booking) => void;
  /** The server says it is cancelled: by the venue (full refund, web page 35) or by the player elsewhere. */
  markCancelledByServer: (id: string, r: { refund: number; charge: number; at: number; by: 'player' | 'venue' }) => void;
  cancel: (id: string, reason: string, terms: { charge: number; refund: number; chargePercent: number }) => Booking | undefined;
  rate: (id: string, rating: Omit<Rating, 'at'>) => void;
  skipRating: (id: string) => void;
  transfer: (id: string, player: { name: string; mobile: string }) => void;
  seedDemo: (uid: string) => void;
};

const ALPHANUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = (n: number) => Array.from({ length: n }, () => ALPHANUM[Math.floor(Math.random() * ALPHANUM.length)]).join('');
export const newRefundId = () => `RFD-${randomCode(6)}`;
export const newPaymentId = () => `pay_${randomCode(12)}`;

export function bookingStart(b: Pick<Booking, 'date' | 'startHour'>): Date {
  const [y, m, d] = b.date.split('-').map(Number);
  return new Date(y, m - 1, d, b.startHour);
}

export function bookingEnd(b: Pick<Booking, 'date' | 'startHour' | 'hours'>): Date {
  const s = bookingStart(b);
  return new Date(s.getTime() + b.hours * 3_600_000);
}

export type BookingPhase = 'upcoming' | 'completed' | 'cancelled';

/** A confirmed booking counts as upcoming until its last hour ends. */
export function bookingPhase(b: Booking, now: Date): BookingPhase {
  if (b.status === 'cancelled') return 'cancelled';
  return bookingEnd(b).getTime() > now.getTime() ? 'upcoming' : 'completed';
}

export type RefundStage = 'processing' | 'refunded';

/** TODO(backend): the `refund.processed` webhook moves a refund to Refunded (§5.3 step 4); the mock does it on the expected date. */
export function refundStage(r: Refund, now: Date): RefundStage {
  return dateKey(now) >= r.expectedBy ? 'refunded' : 'processing';
}

/** Hours the player already has on a date, across every venue and court (§6: max 3 hours per day). */
export function bookedHoursOn(bookings: Booking[], uid: string, date: string): number {
  return bookings.filter((b) => b.uid === uid && b.status === 'confirmed' && b.date === date).reduce((n, b) => n + b.hours, 0);
}

/** Courts taken by confirmed web bookings. TODO(backend): availability comes from `booking_slots` (§5.2 step 1). */
export function isTakenByBooking(bookings: Booking[], venueId: string, sport: SportCode, court: number, date: string, hour: number): boolean {
  return bookings.some(
    (b) => b.status === 'confirmed' && b.venueId === venueId && b.sport === sport && b.court === court && b.date === date && hour >= b.startHour && hour < b.startHour + b.hours,
  );
}

const toDemoRow = (b: Booking): BookingRow => ({
  code: b.id,
  user_id: b.uid,
  customer_name: 'Demo player',
  customer_mobile: '+919876543210',
  venue_id: b.venueId,
  sport_code: b.sport,
  court_no: b.court + 1,
  slot_date: b.date,
  start_hour: b.startHour,
  hours: b.hours,
  players: b.players,
  equipment: b.equipment,
  total: b.total,
  discount: b.coupon?.discount ?? 0,
  paid: b.paid,
  coupon: b.coupon?.code ?? null,
  method: b.method,
  status: b.status,
  refund_amount: b.refund?.amount ?? null,
  refund_charge: b.refund?.charge ?? null,
  cancelled_by: b.cancelledBy ?? null,
  cancelled_at: b.cancelledAt ? new Date(b.cancelledAt).toISOString() : null,
  created_at: new Date(b.createdAt).toISOString(),
});

/** "Ambattur Sports Complex" etc. need the catalog; undefined if the venue was removed. */
export const bookingVenue = (b: Booking) => getVenue(b.venueId);

/** Only the player's own bookings, newest first. */
export function myBookings(bookings: Booking[], uid: string | undefined): Booking[] {
  return uid ? bookings.filter((b) => b.uid === uid).sort((a, b) => b.createdAt - a.createdAt) : [];
}

/**
 * Bookings, refunds and ratings as this browser shows them (web pages 15 – 23). Signed-in players' bookings are made and
 * cancelled in the shared database first (`placeBooking` / `cancelMyBooking` in lib/live.ts); this is the local copy.
 * Ratings, transfers and guardian details stay here (the database has no columns for them yet).
 * TODO(payments): confirmation comes from the Razorpay webhook (§5.2 step 7).
 */
export const useBookings = create<BookingsState>()(
  persist(
    (set, get) => ({
      bookings: [],
      seq: 24816,
      add: (input, id) => {
        const seq = id ? get().seq : get().seq + 1;
        const booking: Booking = { ...input, id: id ?? `PA-${seq}`, status: 'confirmed', createdAt: Date.now(), paymentId: newPaymentId() };
        set((s) => ({ seq, bookings: [booking, ...s.bookings.filter((b) => b.id !== booking.id)] }));
        useNotifications.getState().push({ uid: booking.uid, kind: 'booking', key: 'confirmed', vars: { id: booking.id }, href: `/booking/${booking.id}` });
        return booking;
      },
      cancel: (id, reason, terms) => {
        const b = get().bookings.find((x) => x.id === id);
        if (!b || b.status !== 'confirmed') return undefined;
        const now = new Date();
        const refund: Refund = {
          id: newRefundId(),
          amount: terms.refund,
          charge: terms.charge,
          chargePercent: terms.chargePercent,
          initiatedAt: now.getTime(),
          expectedBy: dateKey(addWorkingDays(now, REFUND_DAYS[b.method].max)),
        };
        const next: Booking = { ...b, status: 'cancelled', cancelledAt: now.getTime(), cancelReason: reason, cancelledBy: 'player', refund };
        set((s) => ({ bookings: s.bookings.map((x) => (x.id === id ? next : x)) }));
        useNotifications.getState().push({ uid: b.uid, kind: 'refund', key: 'refundStarted', vars: { amount: refund.amount, id: refund.id }, href: `/booking/${id}/refund` });
        return next;
      },
      importBooking: (b) => set((s) => (s.bookings.some((x) => x.id === b.id) ? s : { bookings: [b, ...s.bookings] })),
      markCancelledByServer: (id, r) => {
        const b = get().bookings.find((x) => x.id === id);
        if (!b || b.status !== 'confirmed') return;
        const refund: Refund = {
          id: newRefundId(),
          amount: r.refund,
          charge: r.charge,
          chargePercent: b.paid ? Math.round((r.charge / b.paid) * 100) : 0,
          initiatedAt: r.at,
          expectedBy: dateKey(addWorkingDays(new Date(r.at), REFUND_DAYS[b.method].max)),
        };
        const next: Booking = { ...b, status: 'cancelled', cancelledAt: r.at, cancelledBy: r.by, cancelReason: r.by === 'venue' ? 'venue' : 'changeOfPlans', refund };
        set((s) => ({ bookings: s.bookings.map((x) => (x.id === id ? next : x)) }));
      },
      rate: (id, rating) => set((s) => ({ bookings: s.bookings.map((x) => (x.id === id ? { ...x, rating: { ...rating, at: Date.now() } } : x)) })),
      skipRating: (id) => set((s) => ({ bookings: s.bookings.map((x) => (x.id === id ? { ...x, ratingSkipped: true } : x)) })),
      transfer: (id, player) => set((s) => ({ bookings: s.bookings.map((x) => (x.id === id ? { ...x, player } : x)) })),
      seedDemo: (uid) => {
        if (get().bookings.some((b) => b.uid === uid)) return;
        const today = new Date();
        const day = (offset: number) => dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset));
        const make = (
          seq: number,
          p: { sport: SportCode; court: number; offset: number; startHour: number; hours: number; players: number; pricePerHour: number; equipment?: BookedItem[]; coupon?: boolean; method?: PayMethod },
        ): Booking => {
          const equipment = p.equipment ?? [];
          const q = quote(p.pricePerHour, p.hours, equipment.map((e) => ({ unitPrice: e.price, qty: e.qty })));
          const discount = p.coupon ? 4700 : 0;
          return {
            id: `PA-${seq}`,
            uid,
            venueId: 'ambattur-sports-complex',
            sport: p.sport,
            court: p.court,
            date: day(p.offset),
            startHour: p.startHour,
            hours: p.hours,
            players: p.players,
            equipment,
            pricePerHour: p.pricePerHour,
            courtTotal: q.court,
            equipmentTotal: q.equipment,
            gst: q.gst,
            total: q.total,
            coupon: p.coupon ? { code: 'PLAY10', discount } : null,
            paid: q.total - discount,
            method: p.method ?? 'upi',
            methodLabel: p.method === 'card' ? '•••• 4242' : 'player@okaxis',
            paymentId: newPaymentId(),
            createdAt: Date.now() + p.offset * 86_400_000,
            status: 'confirmed',
          };
        };
        const upcoming = make(24817, { sport: 'badminton', court: 1, offset: 3, startHour: 18, hours: 2, players: 2, pricePerHour: 200, coupon: true, equipment: [{ id: 'racket', qty: 2, price: 30 }, { id: 'shuttle', qty: 1, price: 20 }] });
        const played1 = make(24790, { sport: 'badminton', court: 0, offset: -2, startHour: 18, hours: 1, players: 2, pricePerHour: 200 });
        const played2 = make(24711, { sport: 'table_tennis', court: 1, offset: -5, startHour: 19, hours: 1, players: 2, pricePerHour: 100, method: 'card' });
        const cancelledAt = Date.now() - 4 * 86_400_000;
        const gone = make(24602, { sport: 'chess', court: 0, offset: 2, startHour: 16, hours: 1, players: 2, pricePerHour: 50 });
        const refund: Refund = {
          id: 'RFD-7K2Q9X',
          amount: gone.paid - Math.round(gone.paid / 10 / 100) * 100,
          charge: Math.round(gone.paid / 10 / 100) * 100,
          chargePercent: 10,
          initiatedAt: cancelledAt,
          expectedBy: dateKey(addWorkingDays(new Date(cancelledAt), 3)),
        };
        const cancelled: Booking = { ...gone, status: 'cancelled', cancelledAt, cancelReason: 'changeOfPlans', cancelledBy: 'player', refund, createdAt: cancelledAt - 86_400_000 };
        set((s) => ({ seq: Math.max(s.seq, 24817), bookings: [upcoming, cancelled, played1, played2, ...s.bookings] }));
        // Demo mode: the same history exists in the demo database, so the admin pages can find (and cancel) it.
        if (!LIVE) importDemoBookings([upcoming, cancelled, played1, played2].map((b) => toDemoRow(b)));
        const n = useNotifications.getState();
        n.push({ uid, kind: 'booking', key: 'confirmed', vars: { id: upcoming.id }, href: `/booking/${upcoming.id}`, read: true });
        n.push({ uid, kind: 'refund', key: 'refundStarted', vars: { amount: refund.amount, id: refund.id }, href: `/booking/${cancelled.id}/refund`, read: true });
      },
    }),
    { name: 'playarena.web.bookings', storage: createJSONStorage(() => localStorage) },
  ),
);
