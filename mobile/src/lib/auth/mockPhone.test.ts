import assert from 'node:assert/strict';
import { test } from 'node:test';

import { withMockPhone } from './mockPhone.ts';
import type { AuthService, AuthUser } from './types.ts';

function fake() {
  let emit: (u: AuthUser | null) => void = () => {};
  const service = {
    onUserChanged: (l: typeof emit) => {
      emit = l;
      return () => {};
    },
  } as unknown as AuthService;
  return { service, emit: (u: AuthUser | null) => emit(u) };
}
const user = (uid: string): AuthUser => ({ uid, phoneNumber: null, email: null, displayName: null });

test('waits for Firebase, then the Google user wins over the test phone user', () => {
  const real = fake();
  const mock = fake();
  const seen: (string | null)[] = [];
  withMockPhone(real.service, mock.service).onUserChanged((u) => seen.push(u?.uid ?? null));
  mock.emit(null);
  assert.deepEqual(seen, []);
  real.emit(null);
  mock.emit(user('phone'));
  real.emit(user('google'));
  assert.deepEqual(seen, [null, 'phone', 'google']);
});
