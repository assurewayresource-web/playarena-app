import { useBooking } from '@/stores/booking';
import { useBookings } from '@/stores/bookings';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';

import { dateKey } from '../venues/availability';
import { getVenue, getVenueSport } from '../venues/catalog';
import { couponDiscount, couponProblem, findCoupon, type CouponContext } from './coupons';
import { quote } from './pricing';

/**
 * Everything Payment and Payment failed need about the held checkout: venue, sport, the price lines and the coupon.
 * TODO(backend): `create-order` re-validates the hold and coupon and returns the payable amount (§5.2 step 5).
 */
export function useCheckout() {
  const hold = useBooking((s) => s.hold);
  const players = useBooking((s) => s.players);
  const rented = useBooking((s) => s.equipment);
  const code = useBooking((s) => s.coupon);
  const user = useSession((s) => s.user);
  const locationId = useProfileStore((s) => (user ? (s.profiles[user.uid]?.locationId ?? null) : null));
  const bookings = useBookings((s) => s.bookings);

  const venue = getVenue(hold?.venueId);
  const sport = getVenueSport(venue, hold?.sport);
  if (!hold || !venue || !sport || !user) return null;

  const items = sport.equipment.filter((e) => rented[e.id]).map((e) => ({ item: e, qty: e.perPlayer ? players : 1 }));
  const q = quote(
    sport.price,
    hold.hours,
    items.map((i) => ({ unitPrice: i.item.price, qty: i.qty })),
  );

  const mine = bookings.filter((b) => b.uid === user.uid);
  const usedCodes: Record<string, number> = {};
  for (const b of mine) if (b.coupon && b.status === 'confirmed') usedCodes[b.coupon.code] = (usedCodes[b.coupon.code] ?? 0) + 1;
  const couponCtx: CouponContext = { sport: sport.code, locationId, today: dateKey(new Date()), paidBookings: mine.length, usedCodes };

  const coupon = findCoupon(code ?? '');
  // A coupon that stopped being valid (another sport, used up …) is ignored rather than charged wrongly.
  const applied = code && coupon && couponProblem(coupon, couponCtx) === null ? coupon : null;
  const discount = applied ? couponDiscount(applied, q.court) : 0;

  return { hold, venue, sport, players, items, quote: q, coupon: applied, discount, payable: q.total - discount, couponCtx, uid: user.uid };
}

export type Checkout = NonNullable<ReturnType<typeof useCheckout>>;
