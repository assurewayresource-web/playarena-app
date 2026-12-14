import Constants from 'expo-constants';

import { firebaseAuthService } from './firebase';
import { mockAuthService } from './mock';
import { withMockPhone } from './mockPhone';
import type { AuthService } from './types';
import { isTestBuild } from '@/lib/testBuild';

export * from './types';
export { MOCK_OTP } from './mock';

/** Baked in at build time by app.config.ts (true when google-services.json was present). */
const firebaseConfigured = Constants.expoConfig?.extra?.firebaseEnabled === true;

/**
 * Everything is mocked when explicitly requested, or when this build has no Firebase config
 * (e.g. Expo Go, or a dev build without google-services.json).
 */
const allMock = process.env.EXPO_PUBLIC_AUTH_MODE === 'mock' || !firebaseConfigured;

/** Phone OTP can stay on the test code while Google sign-in is real (EXPO_PUBLIC_PHONE_AUTH=mock). */
export const isMockPhone = allMock || process.env.EXPO_PUBLIC_PHONE_AUTH === 'mock';

if (isMockPhone && !isTestBuild) {
  // The test code would let anyone sign in as any number.
  throw new Error('Release build with test sign-in. Add google-services.json and unset EXPO_PUBLIC_AUTH_MODE / EXPO_PUBLIC_PHONE_AUTH.');
}

export const auth: AuthService = allMock
  ? mockAuthService
  : isMockPhone
    ? withMockPhone(firebaseAuthService, mockAuthService)
    : firebaseAuthService;
