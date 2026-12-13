import { create } from 'zustand';

import type { PayMethod } from '@/features/booking/cancellation';
import type { SportCode } from '@/features/profile/types';

/** §6: a slot is held for 10 minutes during checkout. */
export const HOLD_MINUTES = 10;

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

type BookingState = {
  hold: Hold | null;
  players: number;
  /** Equipment item id → rented. */
  equipment: Record<string, boolean>;
  /** undefined = not chosen yet, null = removed by the player. */
  coupon: string | null | undefined;
  method: PayMethod;
  setCoupon: (coupon: string | null) => void;
  setMethod: (method: PayMethod) => void;
  placeHold: (hold: Omit<Hold, 'expiresAt'>, players: number) => void;
  /** Drop one hour from either end of a multi-hour hold (Review booking trash icon). */
  dropHour: (hour: number) => void;
  setPlayers: (players: number) => void;
  toggleEquipment: (id: string) => void;
  release: () => void;
};

/**
 * The checkout in progress (screens 19–21). Not persisted: a hold never outlives the app session.
 * TODO(backend): placeHold → Edge Function `create-hold` (§5.2 step 2), which owns the expiry and answers
 * "Slot just got booked" on a conflict; release → let the hold expire or cancel it server-side.
 */
export const useBooking = create<BookingState>()((set, get) => ({
  hold: null,
  players: 1,
  equipment: {},
  coupon: undefined,
  method: 'upi',
  setCoupon: (coupon) => set({ coupon }),
  setMethod: (method) => set({ method }),
  placeHold: (hold, players) => {
    const prev = get().hold;
    // Re-holding the same court and date (back from Review, tweak, Continue) keeps the add-ons the user chose.
    const same = prev && prev.venueId === hold.venueId && prev.sport === hold.sport && prev.court === hold.court && prev.date === hold.date;
    // The same slots again keep their original expiry, so Back + Continue can't extend a hold forever.
    const unchanged = same && prev.startHour === hold.startHour && prev.hours === hold.hours && prev.expiresAt > Date.now();
    set({
      hold: { ...hold, expiresAt: unchanged ? prev.expiresAt : Date.now() + HOLD_MINUTES * 60_000 },
      players: same ? get().players : players,
      equipment: same ? get().equipment : {},
      coupon: same ? get().coupon : undefined,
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
  release: () => set({ hold: null, equipment: {}, coupon: undefined }),
}));
