// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addWorkingDays, cancelTerms, cancelTier } from './cancellation.ts';
import { couponDiscount, couponProblem, courtInclGst, findCoupon, type CouponContext } from './coupons.ts';
import { hourlyPrices } from './priceRules.ts';
import { quote, quoteHours } from './pricing.ts';

// Thu 17 Dec 2026, 6 PM, 2 hours of badminton (₹400 court).
const ctx: CouponContext = { sport: 'badminton', locationId: 'ambattur', today: '2026-12-14', weekday: 4, startHour: 18, hours: 2, court: 40000, previousBookings: 0, usedCodes: {} };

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
  assert.equal(couponDiscount(findCoupon('PLAY10')!, 1000 * 100), 10000); // 10% of ₹1,180 = ₹118 → capped ₹100
  assert.equal(couponDiscount(findCoupon('DUO40')!, 30 * 100), 3500); // ₹40 off a ₹35 court (incl. GST) → ₹35
});

test('coupon eligibility (same rules as the app and the database)', () => {
  assert.equal(couponProblem(findCoupon('NOPE'), ctx), 'unknown');
  assert.equal(couponProblem(findCoupon('PLAY10'), ctx), null);
  assert.equal(couponProblem(findCoupon('PLAY10'), { ...ctx, previousBookings: 3 }), 'firstOnly');
  assert.equal(couponProblem(findCoupon('PLAY10'), { ...ctx, today: '2027-02-01' }), 'expired');
  assert.equal(couponProblem(findCoupon('PLAY10'), { ...ctx, today: '2026-11-30' }), 'notStarted');
  assert.equal(couponProblem(findCoupon('EARLY15'), ctx), 'window');
  assert.equal(couponProblem(findCoupon('EARLY15'), { ...ctx, startHour: 9 }), null);
  assert.equal(couponProblem(findCoupon('EARLY15'), { ...ctx, startHour: 9, weekday: 6 }), 'weekdays');
  assert.equal(couponProblem(findCoupon('WEEKEND20'), { ...ctx, startHour: 9, hours: 1 }), 'weekends');
  assert.equal(couponProblem(findCoupon('DUO40'), { ...ctx, hours: 1, court: 20000 }), 'minHours');
  assert.equal(couponProblem(findCoupon('DUO40'), { ...ctx, court: 30000 }), 'minCourt');
  assert.equal(couponProblem({ ...findCoupon('PLAY10')!, perUserLimit: 1 }, { ...ctx, usedCodes: { PLAY10: 1 } }), 'used');
  assert.equal(couponProblem({ ...findCoupon('PLAY10')!, totalLimit: 5, usedCount: 5 }, ctx), 'soldOut');
  assert.equal(couponProblem({ ...findCoupon('PLAY10')!, sports: ['chess'] }, ctx), 'sport');
});

test('time-based prices: the highest-priority matching rule wins', () => {
  const rules = [
    { days: [6, 7], from: 17, to: 22, price: 260, priority: 2 },
    { days: [1, 2, 3, 4, 5, 6, 7], from: 9, to: 12, price: 160, priority: 1 },
  ];
  assert.deepEqual(hourlyPrices(200, rules, '2026-12-19', 16, 3), [200, 260, 260]); // Saturday
  assert.deepEqual(hourlyPrices(200, rules, '2026-12-17', 11, 2), [160, 200]); // Thursday, 11 AM – 1 PM
  assert.equal(quoteHours([200, 260]).total, 54300); // ₹460 + ₹83 GST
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
