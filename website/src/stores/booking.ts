import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { SportCode } from '@/lib/profile';

import { RULES } from '@/lib/venues/rules';

/** Minutes a slot is held during checkout (admin-set; §6 default 10). */
export const holdMinutes = () => RULES.holdMinutes;

export type Hold = {
  venueId: string;
  sport: SportCode;
  /** 0-based court index. */
  court: number;
  /** Local date "YYYY-MM-DD". */
  date: string;
  startHour: number;
  hours: number;
  /** ms since epoch. */
  expiresAt: number;
};

/** Why Payment failed: the gateway said no, or the database refused the booking (slot taken, daily limit, coupon, window). */
export type PayFailure = { reason: 'declined' | 'upiTimeout' | 'upiDeclined' | 'taken' | 'limit' | 'coupon' | 'window' | 'failed'; ref: string; amount: number };

type BookingState = {
  hold: Hold | null;
  players: number;
  /** Equipment item id → rented. */
  equipment: Record<string, boolean>;
  /** Coupon code applied on Payment (one per booking). */
  coupon: string | null;
  /** False until the player picks or removes a coupon; until then PLAY10 is offered automatically (as in the app). */
  couponChosen: boolean;
  /** Boxing under 18 (§6): guardian name + mobile asked at review. */
  guardian: { name: string; mobile: string } | null;
  /** Last failed payment, for the Payment failed page. */
  failure: PayFailure | null;
  setCoupon: (code: string | null) => void;
  setGuardian: (guardian: { name: string; mobile: string } | null) => void;
  setFailure: (failure: PayFailure | null) => void;
  placeHold: (hold: Omit<Hold, 'expiresAt'>, players: number) => void;
  /** Drop one hour from either end of a multi-hour hold (Review booking trash icon). */
  dropHour: (hour: number) => void;
  setPlayers: (players: number) => void;
  toggleEquipment: (id: string) => void;
  release: () => void;
};

/**
 * The checkout in progress (web pages 10–12). Same logic as mobile/src/stores/booking.ts.
 * Kept in sessionStorage so a page refresh keeps the hold, but a new tab or browser session does not.
 * TODO(backend): placeHold → Edge Function `create-hold` (§5.2 step 2), which owns the expiry and answers
 * "Slot just got booked" on a conflict; release → let the hold expire or cancel it server-side.
 */
export const useBooking = create<BookingState>()(
  persist(
    (set, get) => ({
      hold: null,
      players: 1,
      equipment: {},
      coupon: null,
      couponChosen: false,
      guardian: null,
      failure: null,
      setCoupon: (coupon) => set({ coupon, couponChosen: true }),
      setGuardian: (guardian) => set({ guardian }),
      setFailure: (failure) => set({ failure }),
      placeHold: (hold, players) => {
        const prev = get().hold;
        // Re-holding the same court and date (back from Review, tweak, Continue) keeps the add-ons the user chose.
        const same =
          prev &&
          prev.venueId === hold.venueId &&
          prev.sport === hold.sport &&
          prev.court === hold.court &&
          prev.date === hold.date;
        // The same slots again keep their original expiry, so Back + Continue can't extend a hold forever.
        const unchanged =
          same && prev.startHour === hold.startHour && prev.hours === hold.hours && prev.expiresAt > Date.now();
        set({
          hold: { ...hold, expiresAt: unchanged ? prev.expiresAt : Date.now() + RULES.holdMinutes * 60_000 },
          players: same ? get().players : players,
          equipment: same ? get().equipment : {},
          coupon: same ? get().coupon : null,
          couponChosen: same ? get().couponChosen : false,
          guardian: same ? get().guardian : null,
          failure: null,
        });
      },
      dropHour: (hour) => {
        const hold = get().hold;
        if (!hold || hold.hours <= 1) return;
        if (hour === hold.startHour) set({ hold: { ...hold, startHour: hold.startHour + 1, hours: hold.hours - 1 } });
        else if (hour === hold.startHour + hold.hours - 1) set({ hold: { ...hold, hours: hold.hours - 1 } });
      },
      setPlayers: (players) => set({ players }),
      toggleEquipment: (id) => set((s) => ({ equipment: { ...s.equipment, [id]: !s.equipment[id] } })),
      release: () => set({ hold: null, equipment: {}, coupon: null, couponChosen: false, guardian: null, failure: null }),
    }),
    { name: 'playarena.web.booking', storage: createJSONStorage(() => sessionStorage) },
  ),
);
