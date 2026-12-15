import type { CouponRow } from '../backend/types.ts';
import { GST_PERCENT } from './pricing.ts';

/**
 * Coupons (§6.1), the same model as the shared `coupons` table and the app (mobile/src/features/booking/coupons.ts).
 * Applied to **court charges incl. GST**; one coupon per booking. Money is integer paise.
 * `refreshLive` replaces the list with the database's; the database re-checks the coupon when the booking is made.
 */
export type Coupon = {
  code: string;
  kind: 'percent' | 'flat';
  /** Percent (10 = 10%), or paise for a flat coupon. */
  value: number;
  /** Paise; percent coupons only. */
  maxDiscount?: number;
  /** "YYYY-MM-DD", both ends included. */
  validFrom: string;
  validUntil: string;
  /** Sport codes / location ids it is limited to; undefined = all. */
  sports?: string[];
  locationIds?: string[];
  perUserLimit?: number;
  totalLimit?: number;
  usedCount: number;
  /** Every booked hour must fall inside [from, to). */
  window?: { from: number; to: number };
  days?: 'weekdays' | 'weekends';
  minHours?: number;
  /** Minimum court charges excl. GST, paise. */
  minCourt?: number;
  /** Usable only while the player has fewer bookings than this. */
  firstBookings?: number;
};

export const fromRow = (r: CouponRow): Coupon => ({
  code: r.code,
  kind: r.kind,
  value: r.value,
  maxDiscount: r.max_discount ?? undefined,
  validFrom: r.valid_from,
  validUntil: r.valid_until,
  sports: r.sports ?? undefined,
  locationIds: r.location_ids ?? undefined,
  perUserLimit: r.per_user_limit ?? undefined,
  totalLimit: r.total_limit ?? undefined,
  usedCount: r.used_count ?? 0,
  window: r.window_from !== null && r.window_to !== null ? { from: r.window_from, to: r.window_to } : undefined,
  days: r.days ?? undefined,
  minHours: r.min_hours ?? undefined,
  minCourt: r.min_court ?? undefined,
  firstBookings: r.first_bookings ?? undefined,
});

/** The seed rows of migration 0004, used until the database answers (and in tests). */
export const COUPONS: Coupon[] = [
  { code: 'PLAY10', kind: 'percent', value: 10, maxDiscount: 10000, firstBookings: 3, validFrom: '2026-12-01', validUntil: '2027-01-31', usedCount: 0 },
  { code: 'EARLY15', kind: 'percent', value: 15, window: { from: 9, to: 11 }, days: 'weekdays', validFrom: '2026-12-01', validUntil: '2027-01-15', usedCount: 0 },
  { code: 'DUO40', kind: 'flat', value: 4000, minHours: 2, minCourt: 40000, validFrom: '2026-12-01', validUntil: '2027-01-31', usedCount: 0 },
  { code: 'WEEKEND20', kind: 'percent', value: 20, window: { from: 9, to: 12 }, days: 'weekends', validFrom: '2026-12-01', validUntil: '2027-01-31', usedCount: 0 },
];

export type CouponContext = {
  sport: string;
  locationId: string | null;
  /** Local date the booking is made, "YYYY-MM-DD". */
  today: string;
  /** Day of the slot, 0 = Sunday. */
  weekday: number;
  startHour: number;
  hours: number;
  /** Court charges excl. GST, paise. */
  court: number;
  /** Bookings the player has already made. */
  previousBookings: number;
  /** How many times the player already used each code. */
  usedCodes: Record<string, number>;
};

export type CouponProblem = 'unknown' | 'notStarted' | 'expired' | 'sport' | 'location' | 'used' | 'firstOnly' | 'window' | 'weekdays' | 'weekends' | 'minHours' | 'minCourt' | 'soldOut';

export function findCoupon(code: string): Coupon | undefined {
  const c = code.trim().toUpperCase();
  return COUPONS.find((x) => x.code === c);
}

/** null = the coupon can be applied. Same checks as the app's `isEligible`, with the reason kept for the page. */
export function couponProblem(c: Coupon | undefined, ctx: CouponContext): CouponProblem | null {
  if (!c) return 'unknown';
  if (ctx.today < c.validFrom) return 'notStarted';
  if (ctx.today > c.validUntil) return 'expired';
  if (c.sports && !c.sports.includes(ctx.sport)) return 'sport';
  if (c.locationIds && (!ctx.locationId || !c.locationIds.includes(ctx.locationId))) return 'location';
  const weekend = ctx.weekday === 0 || ctx.weekday === 6;
  if (c.days === 'weekdays' && weekend) return 'weekdays';
  if (c.days === 'weekends' && !weekend) return 'weekends';
  if (c.window && (ctx.startHour < c.window.from || ctx.startHour + ctx.hours > c.window.to)) return 'window';
  if (c.minHours && ctx.hours < c.minHours) return 'minHours';
  if (c.minCourt && ctx.court < c.minCourt) return 'minCourt';
  if (c.firstBookings && ctx.previousBookings >= c.firstBookings) return 'firstOnly';
  if (c.perUserLimit && (ctx.usedCodes[c.code] ?? 0) >= c.perUserLimit) return 'used';
  if (c.totalLimit && c.usedCount >= c.totalLimit) return 'soldOut';
  return null;
}

/** Court charges incl. GST, in paise rounded to the rupee (₹400 court → ₹472). */
export function courtInclGst(courtPaise: number): number {
  return Math.round((courtPaise * (100 + GST_PERCENT)) / 100 / 100) * 100;
}

/** Discount in paise (whole rupees). Worked example: PLAY10 on ₹400 court → 10% of ₹472 → ₹47. */
export function couponDiscount(c: Coupon, courtPaise: number): number {
  const base = courtInclGst(courtPaise);
  const raw = c.kind === 'flat' ? c.value : Math.round((base * c.value) / 100 / 100) * 100;
  return Math.min(raw, c.maxDiscount ?? raw, base);
}

/** The offer Home advertises: the first coupon that has started and not yet expired (same as the app). */
export function featuredCoupon(today: string): Coupon | undefined {
  return COUPONS.find((c) => today >= c.validFrom && today <= c.validUntil);
}
