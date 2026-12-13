import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cancelTier, expectedRefundDate, refundFor, slotStart } from './cancellation.ts';
import { appliedCoupon, discountFor, findCoupon, type CouponContext } from './coupons.ts';
import { quote } from './pricing.ts';

const worked = quote(200, 2, [
  { unitPrice: 30, qty: 2 },
  { unitPrice: 20, qty: 1 },
]);
const ctx: CouponContext = { weekday: 6, startHour: 18, hours: 2, previousBookings: 0, quote: worked };

test('§6 worked example: PLAY10 takes ₹47 off ₹566, cancelling early refunds ₹467', () => {
  const coupon = appliedCoupon(undefined, ctx)!;
  assert.equal(coupon.code, 'PLAY10');
  const payable = worked.total - discountFor(coupon, worked);
  assert.equal(payable, 51900);
  assert.deepEqual(refundFor(payable, 'early'), { charge: 5200, refund: 46700 });
});

test('coupon eligibility follows day, hours and booking count', () => {
  assert.equal(appliedCoupon(null, ctx), null);
  assert.equal(appliedCoupon('WEEKEND20', ctx), null);
  assert.equal(appliedCoupon('duo40', ctx)?.code, 'DUO40');
  assert.equal(appliedCoupon(undefined, { ...ctx, previousBookings: 3 }), null);
  assert.equal(appliedCoupon('EARLY15', { ...ctx, weekday: 2, startHour: 9 })?.code, 'EARLY15');
  assert.equal(discountFor(findCoupon('PLAY10')!, quote(2000, 3)), 10000);
});

test('cancellation tiers at the 24 h and 6 h boundaries', () => {
  const start = slotStart('2026-12-19', 18);
  const before = (hours: number) => new Date(start.getTime() - hours * 3_600_000);
  assert.equal(cancelTier(start, before(24)), 'early');
  assert.equal(cancelTier(start, before(23.9)), 'late');
  assert.equal(cancelTier(start, before(6)), 'late');
  assert.equal(cancelTier(start, before(5.9)), 'closed');
});

test('refund date skips the weekend', () => {
  // Thu 17 Dec 2026 + 3 working days = Tue 22 Dec.
  assert.equal(expectedRefundDate('upi', new Date(2026, 11, 17)).getDate(), 22);
});
