import { useBooking } from '@/stores/booking';
import { useBookings } from '@/stores/bookings';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';

import { dateKey } from '../venues/availability';
import { courtPrices, getVenue, getVenueSport } from '../venues/catalog';
import { couponDiscount, couponProblem, findCoupon, type CouponContext } from './coupons';
import { parseDateKey } from './useHold';
import { quoteHours } from './pricing';

/**
 * Everything Payment and Payment failed need about the held checkout: venue, sport, the price lines and the coupon.
 * Prices follow the admin's price rules per hour; the database re-checks the coupon when the booking is made.
 * TODO(backend): with Razorpay, `create-order` prices the booking on the server (§5.2 step 5).
 */
export function useCheckout() {
  const hold = useBooking((s) => s.hold);
  const players = useBooking((s) => s.players);
  const rented = useBooking((s) => s.equipment);
  const code = useBooking((s) => s.coupon);
  const chosen = useBooking((s) => s.couponChosen);
  const user = useSession((s) => s.user);
  const locationId = useProfileStore((s) => (user ? (s.profiles[user.uid]?.locationId ?? null) : null));
  const bookings = useBookings((s) => s.bookings);

  const venue = getVenue(hold?.venueId);
  const sport = getVenueSport(venue, hold?.sport);
  if (!hold || !venue || !sport || !user) return null;

  const items = sport.equipment.filter((e) => rented[e.id]).map((e) => ({ item: e, qty: e.perPlayer ? players : 1 }));
  const hourly = courtPrices(sport, hold.date, hold.startHour, hold.hours);
  const q = quoteHours(
    hourly,
    items.map((i) => ({ unitPrice: i.item.price, qty: i.qty })),
  );

  const mine = bookings.filter((b) => b.uid === user.uid);
  const usedCodes: Record<string, number> = {};
  for (const b of mine) if (b.coupon && b.status === 'confirmed') usedCodes[b.coupon.code] = (usedCodes[b.coupon.code] ?? 0) + 1;
  const couponCtx: CouponContext = {
    sport: sport.code,
    locationId,
    today: dateKey(new Date()),
    weekday: parseDateKey(hold.date).getDay(),
    startHour: hold.startHour,
    hours: hold.hours,
    court: q.court,
    previousBookings: mine.length,
    usedCodes,
  };

  // Until the player picks or removes one, PLAY10 is offered when it applies (as in the app).
  const choice = chosen ? code : 'PLAY10';
  const coupon = choice ? findCoupon(choice) : undefined;
  // A coupon that stopped being valid (another sport, used up …) is ignored rather than charged wrongly.
  const applied = coupon && couponProblem(coupon, couponCtx) === null ? coupon : null;
  const discount = applied ? couponDiscount(applied, q.court) : 0;

  return { hold, venue, sport, players, items, hourly, quote: q, coupon: applied, discount, payable: q.total - discount, couponCtx, uid: user.uid };
}

export type Checkout = NonNullable<ReturnType<typeof useCheckout>>;
