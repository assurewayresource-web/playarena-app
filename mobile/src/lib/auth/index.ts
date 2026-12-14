import Constants from 'expo-constants';

import { firebaseAuthService } from './firebase';
import { mockAuthService } from './mock';
import type { AuthService } from './types';

export * from './types';
export { MOCK_OTP } from './mock';

/** Baked in at build time by app.config.ts (true when google-services.json was present). */
const firebaseConfigured = Constants.expoConfig?.extra?.firebaseEnabled === true;

/**
 * Mock auth when explicitly requested, or when this build has no Firebase config
 * (e.g. an emulator dev build before google-services.json is added).
 */
export const isMockAuth = process.env.EXPO_PUBLIC_AUTH_MODE === 'mock' || !firebaseConfigured;

if (isMockAuth && !__DEV__) {
  throw new Error('Release build without Firebase config. Add google-services.json and unset EXPO_PUBLIC_AUTH_MODE.');
}

export const auth: AuthService = isMockAuth ? mockAuthService : firebaseAuthService;
