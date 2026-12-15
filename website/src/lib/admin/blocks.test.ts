import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dayStatus, type BlockLike } from './blocks.ts';

const base = { sport_code: null, court_no: null, start_hour: null, date_to: null, recurrence: 'none', weekday: null } as const;

test('a whole-venue day is closed, a court or part of a day is partial', () => {
  const blocks: BlockLike[] = [
    { ...base, date_from: '2026-12-25' },
    { ...base, date_from: '2026-12-10', sport_code: 'badminton', court_no: 1, start_hour: 9 },
  ];
  assert.equal(dayStatus(blocks, '2026-12-25'), 'closed');
  assert.equal(dayStatus(blocks, '2026-12-10'), 'partial');
  assert.equal(dayStatus(blocks, '2026-12-11'), null);
});

test('weekly blocks repeat on their weekday from the start date', () => {
  const sundays: BlockLike[] = [{ ...base, date_from: '2026-12-06', recurrence: 'weekly', weekday: 7, start_hour: 7, sport_code: 'badminton', court_no: 2 }];
  assert.equal(dayStatus(sundays, '2026-12-13'), 'partial'); // a Sunday
  assert.equal(dayStatus(sundays, '2026-12-14'), null);
  assert.equal(dayStatus(sundays, '2026-11-29'), null); // before it began
});
