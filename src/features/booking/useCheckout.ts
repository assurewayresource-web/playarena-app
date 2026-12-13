import { useBooking } from '@/stores/booking';
import { DEMO_IDS, useBookings } from '@/stores/bookings';
import { useSession } from '@/stores/session';
import { getVenue, getVenueSport } from '@/features/venues/catalog';
import { appliedCoupon, discountFor, type CouponContext } from './coupons';
import { quote } from './pricing';
import { parseDateKey } from './useHold';

/** Everything the payment and coupon screens need about the slot on hold; null without one. */
export function useCheckout() {
  const hold = useBooking((s) => s.hold);
  const players = useBooking((s) => s.players);
  const rented = useBooking((s) => s.equipment);
  const choice = useBooking((s) => s.coupon);
  const method = useBooking((s) => s.method);
  const uid = useSession((s) => s.user?.uid);
  const previousBookings = useBookings((s) => (uid ? (s.byUid[uid] ?? []).filter((b) => b.status === 'confirmed' && !DEMO_IDS.includes(b.id)).length : 0));

  const venue = getVenue(hold?.venueId);
  const sport = getVenueSport(venue, hold?.sport);
  if (!hold || !venue || !sport) return null;

  const items = sport.equipment.filter((e) => rented[e.id]).map((e) => ({ id: e.id, unitPrice: e.price, qty: e.perPlayer ? players : 1 }));
  const q = quote(sport.price, hold.hours, items);
  const date = parseDateKey(hold.date);
  const ctx: CouponContext = { weekday: date.getDay(), startHour: hold.startHour, hours: hold.hours, previousBookings, quote: q };
  const coupon = appliedCoupon(choice, ctx);
  const discount = coupon ? discountFor(coupon, q) : 0;
  return { hold, venue, sport, players, method, date, quote: q, ctx, coupon, discount, payable: q.total - discount, items };
}
