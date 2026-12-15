import assert from 'node:assert/strict';
import { test } from 'node:test';

import { change, maskMobile, overview, ranges, type AdminBooking } from './stats.ts';

const now = new Date(2026, 11, 16, 12); // a Wednesday
const booking = (created: Date, extra: Partial<AdminBooking> = {}): AdminBooking => ({
  code: 'PA-30000', customer_name: null, customer_mobile: null, venue_id: 'v', sport_code: 'chess', court_no: 1,
  slot_date: '2026-12-16', start_hour: 18, hours: 2, players: 2, equipment: [], paid: 50000, method: 'upi',
  status: 'confirmed', refund_amount: null, refund_charge: null, cancelled_by: null, cancelled_at: null, created_at: created.toISOString(), ...extra,
});

test('weeks start on Monday', () => {
  const r = ranges('week', now);
  assert.deepEqual([r.from.getDate(), r.to.getDate(), r.previous.getDate()], [14, 21, 7]);
});

test('revenue is net of refunds; occupancy counts played hours', () => {
  const list = [
    booking(now),
    booking(now, { status: 'cancelled', paid: 10000, refund_amount: 9000, cancelled_at: now.toISOString() }),
    booking(new Date(2026, 11, 15, 9), { slot_date: '2026-12-15' }),
  ];
  const { current, previous } = overview(list, 'today', now, 10);
  assert.deepEqual(current, { revenue: 51000, bookings: 1, occupancy: 20, refunds: 9000 });
  assert.deepEqual(previous, { revenue: 50000, bookings: 1, occupancy: 20, refunds: 0 });
});

test('change and masking', () => {
  assert.equal(change(110, 100), 10);
  assert.equal(change(5, 0), null);
  assert.equal(maskMobile('+919876543210'), '+91 98••• ••210');
});
