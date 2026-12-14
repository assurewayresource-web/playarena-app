import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useBookings } from './bookings';

/**
 * MOCK sign-in for the website preview, same rules as the app's mock mode:
 * any valid Indian mobile number, the OTP is always 123456, and 9999999999 simulates rate limiting.
 * TODO(backend): Firebase Phone Auth for web (reCAPTCHA) + Google sign-in, as in the app's real mode.
 */
export const MOCK_OTP = '123456';

export type SessionUser = {
  uid: string;
  phoneNumber: string | null;
  email: string | null;
  displayName: string | null;
};

export type AuthErrorCode = 'invalidCode' | 'codeExpired' | 'tooManyRequests' | 'generic';

export class AuthError extends Error {
  constructor(public readonly code: AuthErrorCode) {
    super(code);
    this.name = 'AuthError';
  }
}

type SessionState = {
  user: SessionUser | null;
  /** E.164 number the code was sent to; drives the "Verify code" card. */
  pendingPhone: string | null;
  sendCode: (phoneE164: string) => Promise<void>;
  confirmCode: (code: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  cancelCode: () => void;
  signOut: () => void;
};

/** Mock sign-in with this number gets sample booking history. */
export const DEMO_PHONE = '+919876543210';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const useSession = create<SessionState>()(
  persist(
    (set, get) => ({
      user: null,
      pendingPhone: null,
      sendCode: async (phone) => {
        await wait(600);
        if (phone.endsWith('9999999999')) throw new AuthError('tooManyRequests');
        set({ pendingPhone: phone });
      },
      confirmCode: async (code) => {
        await wait(500);
        const phone = get().pendingPhone;
        if (!phone) throw new AuthError('codeExpired');
        if (code !== MOCK_OTP) throw new AuthError('invalidCode');
        const uid = `mock-${phone}`;
        // Demo account: sample bookings (upcoming, completed, cancelled with a refund) so every page has something to show.
        if (phone === DEMO_PHONE) useBookings.getState().seedDemo(uid);
        set({ user: { uid, phoneNumber: phone, email: null, displayName: null }, pendingPhone: null });
      },
      signInWithGoogle: async () => {
        await wait(600);
        set({ user: { uid: 'mock-google', phoneNumber: null, email: 'player@example.com', displayName: 'Test Player' } });
      },
      cancelCode: () => set({ pendingPhone: null }),
      signOut: () => set({ user: null, pendingPhone: null }),
    }),
    {
      name: 'playarena.web.session',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ user: s.user }),
    },
  ),
);
