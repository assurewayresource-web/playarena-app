import type { ConfirmationResult, User } from '@react-native-firebase/auth';

import { isTestBuild } from '@/lib/testBuild';

import { ADMIN_TEST_PHONE } from './mockPhone';
import { AuthError, type AuthErrorCode, type AuthService, type AuthUser } from './types';

/*
 * Native modules are required lazily: importing @react-native-firebase or google-signin at
 * module scope crashes in Expo Go / web, where those native modules don't exist.
 */
type FirebaseAuthModule = typeof import('@react-native-firebase/auth');
type GoogleSigninModule = typeof import('@react-native-google-signin/google-signin');

let firebaseAuth: FirebaseAuthModule | undefined;
function fb(): FirebaseAuthModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- intentional lazy native import (see above)
  firebaseAuth ??= require('@react-native-firebase/auth') as FirebaseAuthModule;
  return firebaseAuth;
}

let google: GoogleSigninModule | undefined;
function gsi(): GoogleSigninModule {
  if (!google) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- intentional lazy native import (see above)
    google = require('@react-native-google-signin/google-signin') as GoogleSigninModule;
    google.GoogleSignin.configure({
      // WEB-type OAuth client from the Firebase project; required to receive an idToken.
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    });
  }
  return google;
}

let pendingConfirmation: ConfirmationResult | null = null;

const FIREBASE_CODES: Record<string, AuthErrorCode> = {
  'auth/invalid-phone-number': 'invalidPhone',
  'auth/missing-phone-number': 'invalidPhone',
  'auth/invalid-verification-code': 'invalidCode',
  'auth/missing-verification-code': 'invalidCode',
  'auth/code-expired': 'codeExpired',
  'auth/session-expired': 'codeExpired',
  'auth/invalid-verification-id': 'codeExpired',
  'auth/too-many-requests': 'tooManyRequests',
  'auth/quota-exceeded': 'tooManyRequests',
  'auth/network-request-failed': 'network',
};

function toAuthError(e: unknown): AuthError {
  if (e instanceof AuthError) return e;
  const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : '';
  return new AuthError(FIREBASE_CODES[code] ?? 'generic', e);
}

function toUser(u: User): AuthUser {
  return { uid: u.uid, phoneNumber: u.phoneNumber, email: u.email, displayName: u.displayName, anonymous: u.isAnonymous };
}

export const firebaseAuthService: AuthService = {
  async sendCode(phoneE164) {
    const { getAuth, signInWithPhoneNumber } = fb();
    try {
      // A Firebase "phone number for testing" needs no app check or SMS; skipping it avoids the browser reCAPTCHA page in test builds.
      if (isTestBuild && phoneE164 === ADMIN_TEST_PHONE) getAuth().settings.appVerificationDisabledForTesting = true;
      pendingConfirmation = await signInWithPhoneNumber(getAuth(), phoneE164);
    } catch (e) {
      throw toAuthError(e);
    }
  },

  async confirmCode(code) {
    if (!pendingConfirmation) throw new AuthError('codeExpired');
    try {
      await pendingConfirmation.confirm(code);
      pendingConfirmation = null;
    } catch (e) {
      throw toAuthError(e);
    }
  },

  async signInWithGoogle() {
    const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = gsi();
    const { getAuth, GoogleAuthProvider, signInWithCredential } = fb();
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      if (!isSuccessResponse(response)) return 'cancelled';
      const { idToken } = response.data;
      if (!idToken) throw new AuthError('generic'); // webClientId missing or wrong type
      await signInWithCredential(getAuth(), GoogleAuthProvider.credential(idToken));
      return 'success';
    } catch (e) {
      if (isErrorWithCode(e)) {
        if (e.code === statusCodes.IN_PROGRESS) return 'cancelled';
        if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new AuthError('playServices', e);
      }
      throw toAuthError(e);
    }
  },

  async signInAnonymously() {
    const { getAuth, signInAnonymously } = fb();
    await signInAnonymously(getAuth());
  },

  onUserChanged(listener) {
    const { getAuth, onAuthStateChanged } = fb();
    return onAuthStateChanged(getAuth(), (u) => listener(u ? toUser(u) : null));
  },

  async getIdToken(forceRefresh = false) {
    const { getAuth } = fb();
    return (await getAuth().currentUser?.getIdToken(forceRefresh)) ?? null;
  },

  async signOut() {
    const { getAuth, signOut } = fb();
    pendingConfirmation = null;
    try {
      await gsi().GoogleSignin.signOut();
    } catch {
      // Not signed in with Google — nothing to do.
    }
    await signOut(getAuth());
  },
};
