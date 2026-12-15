import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  type Auth,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';

import { FIREBASE, FIREBASE_READY } from './config';

/**
 * Google sign-in through the app's Firebase project, so Supabase accepts the same ID token as from the phone.
 * Phone OTP stays on the test code 123456 on the web (owner decision 14 Dec 2026, same as the app).
 */
let auth: Auth | undefined;
function firebaseAuth(): Auth {
  if (!FIREBASE_READY) throw new Error('Firebase is not configured');
  auth ??= getAuth(getApps().length ? getApp() : initializeApp(FIREBASE));
  return auth;
}

export async function googleSignIn(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(firebaseAuth(), provider);
  return result.user;
}

let confirmation: ConfirmationResult | undefined;

/**
 * Real Firebase phone sign-in, used only for the admin test number (a Firebase "phone number for testing", code 123456,
 * same as the app). Test numbers need no SMS or reCAPTCHA challenge, so app verification is switched off for it.
 */
export async function sendTestPhoneCode(phoneE164: string): Promise<void> {
  const a = firebaseAuth();
  a.settings.appVerificationDisabledForTesting = true;
  let box = document.getElementById('pa-recaptcha');
  if (!box) {
    box = document.createElement('div');
    box.id = 'pa-recaptcha';
    document.body.appendChild(box);
  }
  const verifier = new RecaptchaVerifier(a, box, { size: 'invisible' });
  try {
    confirmation = await signInWithPhoneNumber(a, phoneE164, verifier);
  } finally {
    verifier.clear();
  }
}

export async function confirmTestPhoneCode(code: string): Promise<User> {
  if (!confirmation) throw Object.assign(new Error('expired'), { code: 'auth/code-expired' });
  const result = await confirmation.confirm(code);
  confirmation = undefined;
  return result.user;
}

/** Other test numbers (same as the app): a real but anonymous Firebase account, so their bookings reach the database and admin. */
export async function anonymousSignIn(): Promise<User> {
  return (await signInAnonymously(firebaseAuth())).user;
}

export async function firebaseSignOut(): Promise<void> {
  if (FIREBASE_READY && auth) await signOut(auth);
}

/** The signed-in Firebase user's ID token, or null (test sign-ins, signed out). Supabase sends it with every request. */
export async function idToken(): Promise<string | null> {
  if (!FIREBASE_READY) return null;
  const user = firebaseAuth().currentUser;
  return user ? user.getIdToken() : null;
}

/** Resolves once Firebase has restored (or not) the previous session on this browser. */
export function firebaseReady(): Promise<User | null> {
  if (!FIREBASE_READY) return Promise.resolve(null);
  return new Promise((resolve) => {
    const stop = onAuthStateChanged(firebaseAuth(), (user) => {
      stop();
      resolve(user);
    });
  });
}
