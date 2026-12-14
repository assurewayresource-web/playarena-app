import type { SportCode } from '../profile.ts';
import { GST_PERCENT } from './pricing.ts';

/**
 * Coupons (§6.1): percentage or flat, a max discount, a validity window, sports and locations,
 * uses per player and total uses. Applied to **court charges incl. GST**; one coupon per booking.
 * TODO(backend): the coupon list and the final discount come from `create-order` (§5.2 step 5).
 */
export type Coupon = {
  code: string;
  kind: 'percent' | 'flat';
  /** Percent (10 = 10%) or whole rupees. */
  value: number;
  /** Whole rupees; percent coupons only. */
  maxDiscount?: number;
  /** Local dates "YYYY-MM-DD", inclusive. */
  validFrom: string;
  validTo: string;
  /** Empty = every sport. */
  sports: SportCode[];
  /** Empty = every location. */
  locations: string[];
  usesPerPlayer: number;
  /** Only on the player's first paid booking. */
  firstBookingOnly?: boolean;
  /** Keys under `web.coupons.*` for the title and the small print. */
  textKey: string;
};

export const COUPONS: Coupon[] = [
  { code: 'PLAY10', kind: 'percent', value: 10, maxDiscount: 50, validFrom: '2026-12-01', validTo: '2027-03-31', sports: [], locations: [], usesPerPlayer: 3, textKey: 'play10' },
  { code: 'FIRSTGAME', kind: 'flat', value: 75, validFrom: '2026-12-01', validTo: '2027-03-31', sports: [], locations: [], usesPerPlayer: 1, firstBookingOnly: true, textKey: 'firstgame' },
  { code: 'CHESSWEEK', kind: 'percent', value: 20, maxDiscount: 40, validFrom: '2026-12-14', validTo: '2026-12-20', sports: ['chess'], locations: [], usesPerPlayer: 2, textKey: 'chessweek' },
];

export type CouponContext = {
  sport: SportCode;
  locationId: string | null;
  /** Local date of the booking request, "YYYY-MM-DD". */
  today: string;
  /** Paid bookings the player already has (any status). */
  paidBookings: number;
  /** How many times the player already used each code. */
  usedCodes: Record<string, number>;
};

export type CouponProblem = 'unknown' | 'notStarted' | 'expired' | 'sport' | 'location' | 'used' | 'firstOnly';

export function findCoupon(code: string): Coupon | undefined {
  const c = code.trim().toUpperCase();
  return COUPONS.find((x) => x.code === c);
}

/** null = the coupon can be applied. */
export function couponProblem(coupon: Coupon | undefined, ctx: CouponContext): CouponProblem | null {
  if (!coupon) return 'unknown';
  if (ctx.today < coupon.validFrom) return 'notStarted';
  if (ctx.today > coupon.validTo) return 'expired';
  if (coupon.sports.length && !coupon.sports.includes(ctx.sport)) return 'sport';
  if (coupon.locations.length && (!ctx.locationId || !coupon.locations.includes(ctx.locationId))) return 'location';
  if (coupon.firstBookingOnly && ctx.paidBookings > 0) return 'firstOnly';
  if ((ctx.usedCodes[coupon.code] ?? 0) >= coupon.usesPerPlayer) return 'used';
  return null;
}

/** Court charges incl. GST, in paise rounded to the rupee (₹400 court → ₹472). */
export function courtInclGst(courtPaise: number): number {
  return Math.round((courtPaise * (100 + GST_PERCENT)) / 100 / 100) * 100;
}

/** Discount in paise (whole rupees). Worked example: PLAY10 on ₹400 court → 10% of ₹472 → ₹47. */
export function couponDiscount(coupon: Coupon, courtPaise: number): number {
  const base = courtInclGst(courtPaise);
  const raw = coupon.kind === 'percent' ? Math.round((base * coupon.value) / 100 / 100) * 100 : coupon.value * 100;
  const capped = coupon.kind === 'percent' && coupon.maxDiscount !== undefined ? Math.min(raw, coupon.maxDiscount * 100) : raw;
  return Math.min(capped, base);
}
