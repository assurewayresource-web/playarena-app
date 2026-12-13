// Run: node --test src/features/booking/pricing.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatRupees, quote } from './pricing.ts';

test('worked example from §6.1: court ₹200 × 2 hrs + ₹80 equipment', () => {
  const q = quote(200, 2, [
    { unitPrice: 30, qty: 2 },
    { unitPrice: 20, qty: 1 },
  ]);
  assert.deepEqual(q, { court: 40000, equipment: 8000, gst: 8600, total: 56600 });
  assert.equal(formatRupees(q.total), '₹566');
});

test('slot picker total incl. GST: 2 hrs at ₹200 → ₹472', () => {
  assert.equal(formatRupees(quote(200, 2).total), '₹472');
});

test('shown lines add up to the shown total', () => {
  for (const price of [50, 100, 150, 180, 200, 250]) {
    for (let hours = 1; hours <= 3; hours++) {
      const q = quote(price, hours, [{ unitPrice: 30, qty: 3 }]);
      assert.equal(q.court + q.equipment + q.gst, q.total);
      assert.equal(q.gst % 100, 0);
    }
  }
});

test('formatRupees uses Indian grouping', () => {
  assert.equal(formatRupees(5000), '₹50');
  assert.equal(formatRupees(123456700), '₹12,34,567');
  assert.equal(formatRupees(-4700), '−₹47');
});
