import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { isTestBuild } from '@/lib/testBuild';
import { expectedRefundDate, refundFor, type CancelTier, type PayMethod, slotStart } from '@/features/booking/cancellation';
import type { SportCode } from '@/features/profile/types';

export type Refund = {
  id: string;
  /** Paise. */
  amount: number;
  charge: number;
  /** ms since epoch. */
  cancelledAt: number;
  expectedBy: number;
  reason: CancelReason;
};

export const CANCEL_REASONS = ['plans', 'weather', 'health', 'mistake', 'other'] as const;
/** 'venue' is set by the server when the venue blocks the slot (§5.3 step 5). */
export type CancelReason = (typeof CANCEL_REASONS)[number] | 'venue';

export type Booking = {
  /** "PA-24817" */
  id: string;
  venueId: string;
  sport: SportCode;
  /** 0-based court index. */
  court: number;
  /** Local date "YYYY-MM-DD". */
  date: string;
  startHour: number;
  hours: number;
  players: number;
  equipment: { id: string; qty: number }[];
  /** Paise. */
  total: number;
  discount: number;
  paid: number;
  coupon: string | null;
  method: PayMethod;
  createdAt: number;
  status: 'confirmed' | 'cancelled';
  refund?: Refund;
  rating?: Rating;
  /** The rating sheet has opened itself once for this booking. */
  ratePrompted?: boolean;
};

export const RATING_TAGS = ['clean', 'lighting', 'onTime', 'staff', 'equipment'] as const;
export type RatingTag = (typeof RATING_TAGS)[number];
export type Rating = { stars: number; tags: RatingTag[]; comment: string };

/** Sample bookings don't count towards "first 3 bookings" offers. */
export const DEMO_IDS = ['PA-24817', 'PA-24790'];
/** Real bookings are numbered from 24818 up; anything lower is a sample. */
const FIRST_REAL_SEQ = 24818;
export const isDemo = (id: string) => Number(id.slice(3)) < FIRST_REAL_SEQ;

export type NewBooking = Omit<Booking, 'id' | 'createdAt' | 'status' | 'refund' | 'rating' | 'ratePrompted'>;

type BookingsState = {
  /** By Firebase UID, newest first. */
  byUid: Record<string, Booking[]>;
  nextSeq: number;
  /** Accounts that already received the demo booking. */
  seeded: Record<string, boolean>;
  seededPast: Record<string, boolean>;
  /** `id` is given when the database issued the code. */
  add: (uid: string, booking: NewBooking & { id?: string }) => Booking;
  cancel: (uid: string, id: string, tier: Exclude<CancelTier, 'closed'>, reason: CancelReason) => void;
  /** Changes the fields the app may set on an existing booking. */
  patch: (uid: string, id: string, patch: Pick<Booking, 'rating' | 'ratePrompted'>) => void;
  /** A cancellation the server made; money comes from the server, not the §6 tiers. */
  markCancelledByServer: (uid: string, id: string, refund: number, charge: number, cancelledAt: number, reason: CancelReason) => void;
  /** Bookings the database has for this account but this phone does not (new phone, reinstall, another device). */
  addFromServer: (uid: string, list: Booking[]) => void;
  /** Account deletion. */
  removeUser: (uid: string) => void;
  /** Dev builds only: an upcoming and a played sample booking so every list has something to show. */
  seedDemo: (uid: string) => void;
};

const randomCode = (length: number) =>
  Array.from({ length }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

/**
 * The player's bookings, kept on the device.
 * TODO(backend): replace with the `bookings` / `refunds` tables. Confirmation must come from the Razorpay webhook
 * (§5.2 step 7) and cancellation from the `cancel-booking` Edge Function (§5.3), never from the app.
 */
export const useBookings = create<BookingsState>()(
  persist(
    (set, get) => ({
      byUid: {},
      nextSeq: FIRST_REAL_SEQ,
      seeded: {},
      seededPast: {},
      add: (uid, data) => {
        const seq = get().nextSeq;
        const booking: Booking = { ...data, id: data.id ?? `PA-${seq}`, createdAt: Date.now(), status: 'confirmed' };
        set((s) => ({ nextSeq: data.id ? seq : seq + 1, byUid: { ...s.byUid, [uid]: [booking, ...(s.byUid[uid] ?? [])] } }));
        return booking;
      },
      cancel: (uid, id, tier, reason) =>
        set((s) => ({
          byUid: {
            ...s.byUid,
            [uid]: (s.byUid[uid] ?? []).map((b) => {
              if (b.id !== id || b.status !== 'confirmed') return b;
              const { charge, refund } = refundFor(b.paid, tier);
              const now = new Date();
              return {
                ...b,
                status: 'cancelled',
                refund: {
                  id: `RFD-${randomCode(6)}`,
                  amount: refund,
                  charge,
                  cancelledAt: now.getTime(),
                  expectedBy: expectedRefundDate(b.method, now).getTime(),
                  reason,
                },
              };
            }),
          },
        })),
      markCancelledByServer: (uid, id, refund, charge, cancelledAt, reason) =>
        set((s) => ({
          byUid: {
            ...s.byUid,
            [uid]: (s.byUid[uid] ?? []).map((b) =>
              b.id === id && b.status === 'confirmed'
                ? { ...b, status: 'cancelled', refund: { id: `RFD-${randomCode(6)}`, amount: refund, charge, cancelledAt, expectedBy: expectedRefundDate(b.method, new Date(cancelledAt)).getTime(), reason } }
                : b,
            ),
          },
        })),
      patch: (uid, id, patch) =>
        set((s) => ({
          byUid: { ...s.byUid, [uid]: (s.byUid[uid] ?? []).map((b) => (b.id === id ? { ...b, ...patch } : b)) },
        })),
      addFromServer: (uid, list) =>
        set((s) => {
          const mine = s.byUid[uid] ?? [];
          const have = new Set(mine.map((b) => b.id));
          const fresh = list.filter((b) => !have.has(b.id));
          if (!fresh.length) return s;
          return { byUid: { ...s.byUid, [uid]: [...mine, ...fresh].sort((a, b) => b.createdAt - a.createdAt) } };
        }),
      removeUser: (uid) =>
        set((s) => {
          const { [uid]: _gone, ...byUid } = s.byUid;
          return { byUid };
        }),
      seedDemo: (uid) => {
        if (!isTestBuild) return;
        const dayKey = (offset: number) => {
          const d = new Date();
          d.setDate(d.getDate() + offset);
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        };
        const append = (booking: Booking) =>
          set((s) => ({ byUid: { ...s.byUid, [uid]: [...(s.byUid[uid] ?? []), booking] } }));
        const base = { venueId: 'ambattur-sports-complex', method: 'upi', status: 'confirmed' } as const;
        if (!get().seeded[uid]) {
          set((s) => ({ seeded: { ...s.seeded, [uid]: true } }));
          // The §6.1 worked example, as in screens 24–29.
          append({
            ...base,
            id: DEMO_IDS[0],
            sport: 'badminton',
            court: 1,
            date: dayKey(3),
            startHour: 18,
            hours: 2,
            players: 2,
            equipment: [
              { id: 'racket', qty: 2 },
              { id: 'shuttle', qty: 1 },
            ],
            total: 56600,
            discount: 4700,
            paid: 51900,
            coupon: 'PLAY10',
            createdAt: Date.now(),
          });
        }
        if (!get().seededPast[uid]) {
          set((s) => ({ seededPast: { ...s.seededPast, [uid]: true } }));
          // Screen 32: yesterday's chess session, waiting to be rated.
          append({
            ...base,
            id: DEMO_IDS[1],
            sport: 'chess',
            court: 2,
            date: dayKey(-1),
            startHour: 17,
            hours: 1,
            players: 2,
            equipment: [],
            total: 5900,
            discount: 0,
            paid: 5900,
            coupon: null,
            createdAt: Date.now() - 2 * 86_400_000,
          });
        }
        // Keep Home's "Upcoming" filled for demos: add another sample once nothing is left to play.
        const list = get().byUid[uid] ?? [];
        if (!list.some((b) => b.status === 'confirmed' && slotStart(b.date, b.startHour) > new Date())) {
          const lowest = Math.min(Number(DEMO_IDS[1].slice(3)), ...list.map((b) => Number(b.id.slice(3))));
          append({
            ...base,
            id: `PA-${lowest - 1}`,
            venueId: 'feathers-badminton-academy',
            sport: 'badminton',
            court: 1,
            date: dayKey(2),
            startHour: 18,
            hours: 1,
            players: 2,
            equipment: [],
            total: 23600,
            discount: 0,
            paid: 23600,
            coupon: null,
            createdAt: Date.now(),
          });
        }
      },
    }),
    { name: 'playarena.bookings', version: 1, storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** True when a confirmed booking on this device holds that court-hour. */
export function isBookedByPlayer(venueId: string, sport: SportCode, court: number, date: string, hour: number): boolean {
  return Object.values(useBookings.getState().byUid).some((list) =>
    list.some(
      (b) =>
        b.status === 'confirmed' &&
        b.venueId === venueId &&
        b.sport === sport &&
        b.court === court &&
        b.date === date &&
        hour >= b.startHour &&
        hour < b.startHour + b.hours,
    ),
  );
}
