// Run: node --test src/lib/format.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatHour, slotRange } from './format.ts';

test('slotRange keeps one AM/PM when both ends match', () => {
  assert.equal(slotRange(9), '9 – 10 AM');
  assert.equal(slotRange(12), '12 – 1 PM');
  assert.equal(slotRange(18, 2), '6 – 8 PM');
});

test('slotRange shows both across noon and midnight', () => {
  assert.equal(slotRange(11), '11 AM – 12 PM');
  assert.equal(slotRange(23), '11 PM – 12 AM');
});

test('formatHour handles noon and midnight', () => {
  assert.equal(formatHour(12), '12 PM');
  assert.equal(formatHour(24), '12 AM');
});
