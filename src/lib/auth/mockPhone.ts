import type { AuthService, AuthUser } from './types';

/**
 * Dev builds only: phone OTP stays on the test code while Google sign-in is real.
 * A test phone user has no Firebase account, so nothing on a server may trust it.
 */
export function withMockPhone(real: AuthService, mock: AuthService): AuthService {
  return {
    sendCode: (phone) => mock.sendCode(phone),
    confirmCode: (code) => mock.confirmCode(code),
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
      if (await real.getIdToken()) await real.signOut();
      await mock.signOut();
    },
  };
}
