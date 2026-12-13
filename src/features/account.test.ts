// Run: node --test src/features/account.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { taxSplit } from './booking/receipt.ts';
import { buildFeed } from './notifications/feed.ts';

const alerts = { reminders: true, refunds: true, offers: true };
const booking = {
  id: 'PA-1',
  date: '2026-12-19',
  startHour: 18,
  hours: 2,
  createdAt: new Date(2026, 11, 16, 9).getTime(),
  status: 'confirmed',
} as const;
const kinds = (now: Date, extra = {}, settings = alerts) =>
  buildFeed([{ ...booking, ...extra } as never], now, settings).map((i) => i.kind);

test('receipt lines add up to the total', () => {
  assert.deepEqual(taxSplit(56600), { base: 48000, cgst: 4300, sgst: 4300 });
  const odd = taxSplit(27100);
  assert.equal(odd.base + odd.cgst + odd.sgst, 27100);
});

test('reminder appears an hour before and gives way to the rating prompt after the game', () => {
  assert.ok(!kinds(new Date(2026, 11, 19, 16, 59)).includes('reminder'));
  assert.ok(kinds(new Date(2026, 11, 19, 17, 0)).includes('reminder'));
  const after = kinds(new Date(2026, 11, 19, 20, 0));
  assert.ok(after.includes('rate') && !after.includes('reminder'));
});

test('a cancelled booking reports its refund, unless refund alerts are off', () => {
  const refund = { cancelledAt: booking.createdAt, expectedBy: new Date(2026, 11, 21).getTime() };
  const extra = { status: 'cancelled', refund };
  assert.deepEqual(kinds(new Date(2026, 11, 22), extra, { ...alerts, offers: false }), ['refundCredited', 'confirmed', 'refundStarted'].sort((a, b) => (a === 'refundCredited' ? -1 : b === 'refundCredited' ? 1 : 0)));
  assert.deepEqual(kinds(new Date(2026, 11, 22), extra, { ...alerts, offers: false, refunds: false }), ['confirmed']);
});
