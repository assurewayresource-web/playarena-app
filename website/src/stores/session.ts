import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { FIREBASE_READY, LIVE } from '@/lib/backend/config';

import { useBookings } from './bookings';

/**
 * Sign-in, as in the app (owner decision 14 Dec 2026):
 * - Phone OTP stays on the test code 123456 (any valid Indian number; 9999999999 simulates rate limiting).
 *   With the Firebase keys (as in the app, 15 Dec 2026): +91 9000000000 signs in through Firebase as a "phone number for
 *   testing" and the database treats it as an admin; every other number gets an anonymous Firebase account after the
 *   test code, so its bookings reach the database (customer only). If that fails it stays a browser-only test user.
 *   TODO(backend): Firebase Phone Auth for every number once real SMS is switched on.
 * - Google is real Firebase sign-in when website/.env.local has the Firebase keys. Admins sign in with Google:
 *   the database's `admins` table decides who is one. In demo mode Google asks for an email instead, and
 *   admin@playarena.demo is the demo admin.
 */
export const MOCK_OTP = '123456';

export type SessionUser = {
  uid: string;
  phoneNumber: string | null;
  email: string | null;
  displayName: string | null;
};

export type AuthErrorCode = 'invalidCode' | 'codeExpired' | 'tooManyRequests' | 'generic' | 'googleNotSetUp';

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
  /** The number last signed in with; Back on Create profile puts it back in the sign-in box. Not saved. */
  lastPhone: string | null;
  sendCode: (phoneE164: string) => Promise<void>;
  confirmCode: (code: string) => Promise<void>;
  /** `email` is only used in demo mode (no Firebase keys). */
  signInWithGoogle: (email?: string) => Promise<void>;
  cancelCode: () => void;
  signOut: () => void;
  /** Create profile, step 1 → Back: leave the half-made account (nothing is saved yet) and return to the number. */
  backToSignIn: () => void;
};

/** TEMPORARY test admin (same as the app): real Firebase sign-in with code 123456; remove before launch. */
export const ADMIN_TEST_PHONE = '+919000000000';

/** Mock sign-in with this number gets sample booking history. */
export const DEMO_PHONE = '+919876543210';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The saved profile (shared with the app) and whether this account is an admin are known before any page decides where
 * to send the user (an admin goes straight to the admin panel).
 */
async function afterSignIn(uid: string, email: string | null = null) {
  const live = await import('@/lib/live');
  await live.restoreProfile(uid);
  const { isSynced } = await import('@/lib/backend/config');
  const { backend } = await import('@/lib/backend');
  const admin = isSynced(uid) ? await backend.isAdmin(uid, email).catch(() => false) : false;
  live.useLive.setState({ isAdmin: admin });
  // After the caller has stored the user (the next task), or the refresh would see nobody signed in and reset isAdmin.
  setTimeout(() => void live.refreshLive(true), 0);
}

function phoneError(e: unknown): AuthError {
  const code = (e as { code?: string }).code ?? '';
  if (code.includes('invalid-verification-code')) return new AuthError('invalidCode');
  if (code.includes('code-expired') || code.includes('session-expired')) return new AuthError('codeExpired');
  if (code.includes('too-many-requests') || code.includes('quota')) return new AuthError('tooManyRequests');
  return new AuthError('generic');
}

/** The number this sign-in goes through Firebase phone auth with (only the admin test number). */
let viaFirebase = false;

export const useSession = create<SessionState>()(
  persist(
    (set, get) => ({
      user: null,
      pendingPhone: null,
      lastPhone: null,
      sendCode: async (phone) => {
        viaFirebase = FIREBASE_READY && phone === ADMIN_TEST_PHONE;
        if (viaFirebase) {
          const { sendTestPhoneCode } = await import('@/lib/backend/firebase');
          try {
            await sendTestPhoneCode(phone);
          } catch (e) {
            throw phoneError(e);
          }
          set({ pendingPhone: phone });
          return;
        }
        await wait(600);
        if (phone.endsWith('9999999999')) throw new AuthError('tooManyRequests');
        set({ pendingPhone: phone });
      },
      confirmCode: async (code) => {
        await wait(500);
        const phone = get().pendingPhone;
        if (!phone) throw new AuthError('codeExpired');
        if (viaFirebase) {
          const { confirmTestPhoneCode } = await import('@/lib/backend/firebase');
          let u;
          try {
            u = await confirmTestPhoneCode(code);
          } catch (e) {
            throw phoneError(e);
          }
          viaFirebase = false;
          await afterSignIn(u.uid);
          set({ user: { uid: u.uid, phoneNumber: u.phoneNumber ?? phone, email: null, displayName: null }, pendingPhone: null });
          return;
        }
        if (code !== MOCK_OTP) throw new AuthError('invalidCode');
        if (LIVE && FIREBASE_READY) {
          try {
            const { anonymousSignIn } = await import('@/lib/backend/firebase');
            const u = await anonymousSignIn();
            await afterSignIn(u.uid);
            set({ user: { uid: u.uid, phoneNumber: phone, email: null, displayName: null }, pendingPhone: null });
            return;
          } catch {
            // Anonymous sign-in is off in Firebase or failed: carry on as a browser-only test user.
          }
        }
        const uid = `mock-${phone}`;
        // Demo account: sample bookings (upcoming, completed, cancelled with a refund) so every page has something to show.
        // Not on the live database: a made-up booking there would look real (the app seeds it in dev builds only).
        if (phone === DEMO_PHONE && !LIVE) useBookings.getState().seedDemo(uid);
        await afterSignIn(uid);
        set({ user: { uid, phoneNumber: phone, email: null, displayName: null }, pendingPhone: null });
      },
      signInWithGoogle: async (email) => {
        if (FIREBASE_READY) {
          const { googleSignIn } = await import('@/lib/backend/firebase');
          let u;
          try {
            u = await googleSignIn();
          } catch (e) {
            const code = (e as { code?: string }).code ?? '';
            if (code.includes('popup-closed') || code.includes('cancelled-popup')) return;
            throw new AuthError('generic');
          }
          await afterSignIn(u.uid, u.email);
          set({ user: { uid: u.uid, phoneNumber: u.phoneNumber, email: u.email, displayName: u.displayName } });
          return;
        }
        if (LIVE) throw new AuthError('googleNotSetUp');
        await wait(400);
        const address = (email ?? 'player@example.com').trim().toLowerCase();
        const uid = `google-${address}`;
        await afterSignIn(uid, address);
        set({ user: { uid, phoneNumber: null, email: address, displayName: address.split('@')[0] } });
      },
      cancelCode: () => {
        viaFirebase = false;
        set({ pendingPhone: null });
      },
      backToSignIn: () => {
        const phone = get().user?.phoneNumber ?? null;
        get().signOut();
        set({ lastPhone: phone });
      },
      signOut: () => {
        set({ user: null, pendingPhone: null });
        void import('@/lib/backend/firebase').then((f) => f.firebaseSignOut());
        void import('@/lib/live').then((l) => l.useLive.setState({ isAdmin: null }));
      },
    }),
    {
      name: 'playarena.web.session',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ user: s.user }),
    },
  ),
);
