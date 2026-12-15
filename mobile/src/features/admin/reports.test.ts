import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bookingsCsv, csvCell, eachDay, gstSummary, occupancyBySport, revenueByDay } from './reports.ts';
import type { AdminBooking } from './stats.ts';

const b = (extra: Partial<AdminBooking>): AdminBooking => ({
  code: 'PA-30000', customer_name: 'Asha', customer_mobile: null, venue_id: 'v', sport_code: 'badminton', court_no: 1, slot_date: '2026-12-16',
  start_hour: 18, hours: 2, players: 2, equipment: [], paid: 51900, method: 'upi', status: 'confirmed', refund_amount: null, refund_charge: null, cancelled_by: null, cancelled_at: null,
  created_at: new Date(2026, 11, 14, 10).toISOString(), ...extra,
});

test('days are inclusive', () => assert.deepEqual(eachDay('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']));

test('revenue lands on the day money moved', () => {
  const list = [b({}), b({ code: 'PA-2', status: 'cancelled', refund_amount: 46700, cancelled_at: new Date(2026, 11, 15, 9).toISOString() })];
  const days = revenueByDay(list, '2026-12-14', '2026-12-16');
  assert.deepEqual(days.map((d) => d.revenue), [103800, -46700, 0]);
});

test('occupancy is played hours over court-hours', () => {
  const [r] = occupancyBySport([b({})], { badminton: 26 }, '2026-12-16', '2026-12-16');
  assert.equal(r.percent, 8); // 2 of 26
});

test('spreadsheet formulas are defused and quotes escaped', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell('Ravi, K'), '"Ravi, K"');
  assert.equal(csvCell(-5), '-5');
  assert.match(bookingsCsv([b({ customer_name: '=cmd' })], () => 'Venue'), /'=cmd/);
});

test('GST is the 18% inside what was kept', () => {
  const g = gstSummary([b({ paid: 11800 }), b({ paid: 11800, status: 'cancelled', refund_amount: 11800 })]);
  assert.deepEqual(g.total, { gross: 11800, taxable: 10000, gst: 1800 });
  assert.equal(g.cgst + g.sgst, 1800);
});
