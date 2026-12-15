import { GST_PERCENT, type Quote } from './pricing.ts';

/**
 * SAMPLE coupons (screen 22). Money is integer paise.
 * TODO(backend): replace with the `coupons` table; `create-order` re-validates and prices the coupon (§5.2 step 5).
 */
export type Coupon = {
  code: string;
  /** Percent of court charges incl. GST, or a flat amount in paise. */
  percent?: number;
  flat?: number;
  maxDiscount?: number;
  /** Every booked hour must fall inside [from, to). */
  window?: { from: number; to: number };
  days?: 'weekdays' | 'weekends';
  minHours?: number;
  /** Minimum court charges, excl. GST. */
  minCourt?: number;
  /** Usable only while the player has fewer bookings than this. */
  firstBookings?: number;
  /** Sport codes and location ids it is limited to; undefined = all. */
  sports?: string[];
  locationIds?: string[];
  /** "YYYY-MM-DD", both ends included. Sample coupons have none. */
  validFrom?: string;
  validUntil?: string;
};

export const COUPONS: Coupon[] = [
  { code: 'PLAY10', percent: 10, maxDiscount: 10000, firstBookings: 3 },
  { code: 'EARLY15', percent: 15, window: { from: 9, to: 11 }, days: 'weekdays' },
  { code: 'DUO40', flat: 4000, minHours: 2, minCourt: 40000 },
  { code: 'WEEKEND20', percent: 20, window: { from: 9, to: 12 }, days: 'weekends' },
];

/** The offer Home advertises: the first coupon that has started and not yet expired (so admin changes show up). */
export function featuredCoupon(today: string): Coupon | undefined {
  return COUPONS.find((c) => (!c.validFrom || today >= c.validFrom) && (!c.validUntil || today <= c.validUntil));
}

export type CouponContext = {
  /** Day of the slot, 0 = Sunday. */
  weekday: number;
  startHour: number;
  hours: number;
  /** Bookings the player has already made. */
  previousBookings: number;
  quote: Quote;
  /** For coupons limited to a sport or area. */
  sport?: string;
  locationId?: string;
  /** "YYYY-MM-DD" of the slot. */
  date?: string;
};

export function findCoupon(code: string): Coupon | undefined {
  return COUPONS.find((c) => c.code === code.trim().toUpperCase());
}

export function isEligible(c: Coupon, ctx: CouponContext): boolean {
  if (c.sports && ctx.sport && !c.sports.includes(ctx.sport)) return false;
  if (c.locationIds && ctx.locationId && !c.locationIds.includes(ctx.locationId)) return false;
  if (ctx.date && ((c.validFrom && ctx.date < c.validFrom) || (c.validUntil && ctx.date > c.validUntil))) return false;
  const weekend = ctx.weekday === 0 || ctx.weekday === 6;
  if (c.days === 'weekdays' && weekend) return false;
  if (c.days === 'weekends' && !weekend) return false;
  if (c.window && (ctx.startHour < c.window.from || ctx.startHour + ctx.hours > c.window.to)) return false;
  if (c.minHours && ctx.hours < c.minHours) return false;
  if (c.minCourt && ctx.quote.court < c.minCourt) return false;
  if (c.firstBookings && ctx.previousBookings >= c.firstBookings) return false;
  return true;
}

/** Discount in paise, rounded to the rupee. Applies to court charges incl. GST (§6.1). */
export function discountFor(c: Coupon, q: Quote): number {
  const courtInclGst = q.court + Math.round((q.court * GST_PERCENT) / 100 / 100) * 100;
  const raw = c.flat ?? Math.round((courtInclGst * (c.percent ?? 0)) / 100 / 100) * 100;
  return Math.min(raw, c.maxDiscount ?? raw, courtInclGst);
}

/**
 * The coupon in force: `choice` undefined means "not chosen yet" (PLAY10 is offered automatically),
 * null means the player removed it. An ineligible choice is ignored.
 */
export function appliedCoupon(choice: string | null | undefined, ctx: CouponContext): Coupon | null {
  if (choice === null) return null;
  const c = findCoupon(choice ?? 'PLAY10');
  return c && isEligible(c, ctx) ? c : null;
}
