import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AuthService, AuthUser } from './types';

/**
 * Number whose sign-in is REAL (a Firebase "phone number for testing", code 123456) and which the database treats as an
 * admin (see database script 0013). TEMPORARY, for testing: see the PlayArena memory note before launch.
 */
export const ADMIN_TEST_PHONE = '+919000000000';

const PHONE_KEY = 'playarena.testPhone';

/**
 * Dev builds only: phone OTP stays on the test code while Google sign-in is real.
 *
 * - The admin test number signs in through Firebase and is an admin.
 * - Every other number, after the test code, also gets a real but anonymous Firebase account, so the database knows the
 *   person and their bookings show up in admin. They are customers only (no phone claim, never an admin). If the
 *   Anonymous provider is off in Firebase this quietly falls back to a device-only test user that no server trusts.
 */
export function withMockPhone(real: AuthService, mock: AuthService): AuthService {
  let viaFirebase = false;
  let phone: string | null = null; // the number typed at sign-in, shown on the anonymous account
  let anonPending = false;
  let emitNow: () => void = () => {};

  return {
    sendCode(number) {
      viaFirebase = number === ADMIN_TEST_PHONE;
      phone = number;
      return viaFirebase ? real.sendCode(number) : mock.sendCode(number);
    },

    async confirmCode(code) {
      if (viaFirebase) return real.confirmCode(code);
      anonPending = true; // keep the device-only user hidden while the real account is created
      try {
        await mock.confirmCode(code); // checks the code
        try {
          if (!real.signInAnonymously) throw new Error('no anonymous sign-in');
          await real.signInAnonymously();
          if (phone) await AsyncStorage.setItem(PHONE_KEY, phone);
        } catch {
          anonPending = false; // Anonymous sign-in is off or failed: stay a device-only test user
          emitNow();
        }
      } catch (e) {
        anonPending = false;
        throw e;
      }
    },

    signInWithGoogle: () => real.signInWithGoogle(),

    onUserChanged(listener) {
      // Stay silent until Firebase has restored (or ruled out) its session, so a signed-in user isn't bounced.
      let realUser: AuthUser | null | undefined;
      let mockUser: AuthUser | null = null;
      const emit = () => {
        if (realUser === undefined) return;
        if (realUser?.anonymous) {
          const show = (number: string | null) => listener({ ...realUser!, phoneNumber: realUser!.phoneNumber ?? number });
          if (phone) show(phone);
          else void AsyncStorage.getItem(PHONE_KEY).then(show, () => show(null)); // after a restart
        } else if (realUser) listener(realUser);
        else if (!anonPending) listener(mockUser);
      };
      emitNow = emit;
      const stopMock = mock.onUserChanged((u) => {
        mockUser = u;
        emit();
      });
      const stopReal = real.onUserChanged((u) => {
        realUser = u;
        if (u) anonPending = false;
        emit();
      });
      return () => {
        stopMock();
        stopReal();
      };
    },

    async getIdToken(forceRefresh) {
      return (await real.getIdToken(forceRefresh)) ?? mock.getIdToken(forceRefresh);
    },

    async signOut() {
      viaFirebase = false;
      phone = null;
      anonPending = false;
      await AsyncStorage.removeItem(PHONE_KEY);
      await mock.signOut();
      if (await real.getIdToken()) await real.signOut(); // also ends an anonymous account, so the next number starts fresh
    },
  };
}
