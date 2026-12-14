import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fromRow, toRow } from './row.ts';
import type { Profile } from './types.ts';

test('a profile survives the trip, and notification permission stays on the phone', () => {
  const p = { fullName: 'A', email: null, dob: '1998-06-12', gender: null, sports: ['chess'], language: 'ta', locationId: 'ambattur', notifications: 'allowed' } as Profile;
  const row = toRow('uid', p);
  assert.equal('notifications' in row, false);
  assert.deepEqual(fromRow(row, null), { ...p, notifications: null });
});
