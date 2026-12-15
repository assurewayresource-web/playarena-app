import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hourlyPrices, isoWeekday, priceAt, type PriceRule } from './priceRules.ts';
import { quote } from './pricing.ts';

const rules: PriceRule[] = [
  { days: [1, 2, 3, 4, 5], from: 9, to: 12, price: 170 },
  { days: [1, 2, 3, 4, 5, 6, 7], from: 17, to: 22, price: 250, priority: 2 },
  { days: [6, 7], from: 0, to: 24, price: 230, priority: 1 },
];

test('the highest priority rule wins, else the base price', () => {
  assert.equal(priceAt(200, rules, 3, 10), 170); // weekday morning
  assert.equal(priceAt(200, rules, 3, 14), 200); // nothing matches
  assert.equal(priceAt(200, rules, 6, 18), 250); // Saturday evening: peak beats weekend
  assert.equal(priceAt(200, rules, 6, 10), 230);
  assert.equal(priceAt(200, undefined, 6, 10), 200);
});

test('a booking across two price bands is charged hour by hour', () => {
  assert.equal(isoWeekday('2026-12-16'), 3); // a Wednesday
  const prices = hourlyPrices(200, rules, '2026-12-16', 11, 2); // 11–12 morning rate, 12–1 base
  assert.deepEqual(prices, [170, 200]);
  assert.equal(quote(prices, 2).court, 37000);
  assert.equal(quote(200, 2).court, 40000);
});
