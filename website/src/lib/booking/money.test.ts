// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addWorkingDays, cancelTerms, cancelTier } from './cancellation.ts';
import { couponDiscount, couponProblem, courtInclGst, findCoupon, type CouponContext } from './coupons.ts';
import { quote } from './pricing.ts';

const ctx: CouponContext = { sport: 'badminton', locationId: 'ambattur', today: '2026-12-14', paidBookings: 0, usedCodes: {} };

test('worked example §6.1: ₹566 − PLAY10 ₹47 = ₹519; cancel ≥ 24 h → charge ₹52, refund ₹467', () => {
  const q = quote(200, 2, [
    { unitPrice: 30, qty: 2 },
    { unitPrice: 20, qty: 1 },
  ]);
  assert.equal(courtInclGst(q.court), 47200);
  const discount = couponDiscount(findCoupon('play10')!, q.court);
  assert.equal(discount, 4700);
  const paid = q.total - discount;
  assert.equal(paid, 51900);
  const start = new Date(2026, 11, 17, 18);
  const terms = cancelTerms(paid, start, new Date(2026, 11, 14, 13, 5));
  assert.deepEqual(terms, { allowed: true, tier: 'early', chargePercent: 10, charge: 5200, refund: 46700 });
});

test('percent coupons are capped at the max discount; flat coupons never exceed the court charge', () => {
  assert.equal(couponDiscount(findCoupon('PLAY10')!, 200 * 3 * 100), 5000); // 10% of ₹708 = ₹71 → capped ₹50
  assert.equal(couponDiscount(findCoupon('FIRSTGAME')!, 50 * 100), 5900); // ₹75 off a ₹59 court → ₹59
});

test('coupon eligibility', () => {
  assert.equal(couponProblem(findCoupon('NOPE'), ctx), 'unknown');
  assert.equal(couponProblem(findCoupon('PLAY10'), ctx), null);
  assert.equal(couponProblem(findCoupon('PLAY10'), { ...ctx, usedCodes: { PLAY10: 3 } }), 'used');
  assert.equal(couponProblem(findCoupon('FIRSTGAME'), { ...ctx, paidBookings: 1 }), 'firstOnly');
  assert.equal(couponProblem(findCoupon('CHESSWEEK'), ctx), 'sport');
  assert.equal(couponProblem(findCoupon('CHESSWEEK'), { ...ctx, sport: 'chess', today: '2026-12-21' }), 'expired');
  assert.equal(couponProblem(findCoupon('CHESSWEEK'), { ...ctx, sport: 'chess', today: '2026-12-13' }), 'notStarted');
});

test('cancellation edges: exactly 24 h → 10%, exactly 6 h → 50%, just under 6 h → not allowed', () => {
  const start = new Date(2026, 11, 20, 18);
  const before = (h: number) => new Date(start.getTime() - h * 3_600_000);
  assert.equal(cancelTier(start, before(24)), 'early');
  assert.equal(cancelTier(start, before(23.99)), 'late');
  assert.equal(cancelTier(start, before(6)), 'late');
  assert.equal(cancelTier(start, before(5.99)), 'closed');
  assert.deepEqual(cancelTerms(51900, start, before(10)), { allowed: true, tier: 'late', chargePercent: 50, charge: 26000, refund: 25900 });
});

test('refund expected date skips weekends', () => {
  assert.equal(addWorkingDays(new Date(2026, 11, 14), 3).toDateString(), new Date(2026, 11, 17).toDateString()); // Mon → Thu
  assert.equal(addWorkingDays(new Date(2026, 11, 18), 1).toDateString(), new Date(2026, 11, 21).toDateString()); // Fri → Mon
});
