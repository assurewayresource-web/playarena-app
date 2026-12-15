// Copied from mobile/src/features/admin (same numbers on the app and the website).
/** The numbers on screen 38. Money in paise; dates are local "YYYY-MM-DD". */
export type AdminBooking = {
  code: string;
  customer_name: string | null;
  customer_mobile: string | null;
  venue_id: string;
  sport_code: 'badminton' | 'table_tennis' | 'chess' | 'boxing';
  court_no: number;
  slot_date: string;
  start_hour: number;
  hours: number;
  players: number;
  equipment: { id: string; qty: number }[];
  paid: number;
  method: string;
  status: 'confirmed' | 'cancelled';
  refund_amount: number | null;
  refund_charge: number | null;
  cancelled_by: 'player' | 'venue' | null;
  cancelled_at: string | null;
  created_at: string;
};

export type Period = 'today' | 'week' | 'month';

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = (y: number, m: number, d: number) => new Date(y, m, d);

/** [start, end) of the period holding `now`, and of the one before it. Weeks start on Monday. */
export function ranges(period: Period, now: Date) {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  if (period === 'month') return { from: at(y, m, 1), to: at(y, m + 1, 1), previous: at(y, m - 1, 1) };
  const first = period === 'week' ? d - ((now.getDay() + 6) % 7) : d;
  const length = period === 'week' ? 7 : 1;
  return { from: at(y, m, first), to: at(y, m, first + length), previous: at(y, m, first - length) };
}

export type Totals = { revenue: number; bookings: number; occupancy: number; refunds: number };

/** `courtHoursPerDay` = active courts × opening hours, over the venues being shown. */
function totals(list: AdminBooking[], from: Date, to: Date, courtHoursPerDay: number): Totals {
  const inside = (d: Date) => d >= from && d < to;
  // Money counts on the day it moved; occupancy counts on the day played.
  const made = list.filter((b) => inside(new Date(b.created_at)));
  const refunded = list.filter((b) => b.cancelled_at && inside(new Date(b.cancelled_at)));
  const played = list.filter((b) => b.status === 'confirmed' && b.slot_date >= key(from) && b.slot_date < key(to));
  const refunds = refunded.reduce((sum, b) => sum + (b.refund_amount ?? 0), 0);
  const days = Math.round((to.getTime() - from.getTime()) / 86_400_000);
  const capacity = courtHoursPerDay * days;
  return {
    revenue: made.reduce((sum, b) => sum + b.paid, 0) - refunds,
    bookings: made.filter((b) => b.status === 'confirmed').length,
    occupancy: capacity ? Math.round((played.reduce((sum, b) => sum + b.hours, 0) / capacity) * 100) : 0,
    refunds,
  };
}

export function overview(list: AdminBooking[], period: Period, now: Date, courtHoursPerDay: number) {
  const r = ranges(period, now);
  return { current: totals(list, r.from, r.to, courtHoursPerDay), previous: totals(list, r.previous, r.from, courtHoursPerDay) };
}

/** Change in percent, or null when there is nothing to compare with. */
export const change = (now: number, before: number) => (before ? Math.round(((now - before) / Math.abs(before)) * 1000) / 10 : null);

/** "+91 98••• ••210" (§13). */
export const maskMobile = (m: string) => m.replace(/^(\+91)?(\d{2})\d{5}(\d{3})$/, '+91 $2••• ••$3');
