import type { AuthService, AuthUser } from './types';

/**
 * Number whose sign-in is REAL (a Firebase "phone number for testing", code 123456) and which the database treats as an
 * admin (see database script 0013). Every other number is a device-only test user: customer screens only.
 * TEMPORARY, for testing: see the PlayArena memory note before launch.
 */
export const ADMIN_TEST_PHONE = '+919000000000';

/**
 * Dev builds only: phone OTP stays on the test code while Google sign-in is real.
 * A test phone user has no Firebase account, so nothing on a server may trust it, except the admin test number above.
 */
export function withMockPhone(real: AuthService, mock: AuthService): AuthService {
  let viaFirebase = false;
  return {
    sendCode(phone) {
      viaFirebase = phone === ADMIN_TEST_PHONE;
      return viaFirebase ? real.sendCode(phone) : mock.sendCode(phone);
    },
    confirmCode: (code) => (viaFirebase ? real.confirmCode(code) : mock.confirmCode(code)),
    signInWithGoogle: () => real.signInWithGoogle(),

    onUserChanged(listener) {
      // Stay silent until Firebase has restored (or ruled out) its session, so a signed-in user isn't bounced.
      let realUser: AuthUser | null | undefined;
      let mockUser: AuthUser | null = null;
      const emit = () => {
        if (realUser !== undefined) listener(realUser ?? mockUser);
      };
      const stopMock = mock.onUserChanged((u) => {
        mockUser = u;
        emit();
      });
      const stopReal = real.onUserChanged((u) => {
        realUser = u;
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
      if (await real.getIdToken()) await real.signOut();
      await mock.signOut();
    },
  };
}
