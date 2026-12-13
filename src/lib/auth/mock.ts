import { AuthError, type AuthService, type AuthUser } from './types';

/**
 * UI-preview auth for Expo Go / web (EXPO_PUBLIC_AUTH_MODE=mock). Never used in release builds.
 * Any valid number works; the OTP is always 123456. 9999999999 simulates rate limiting.
 */
export const MOCK_OTP = '123456';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

let user: AuthUser | null = null;
let pendingPhone: string | null = null;
const listeners = new Set<(u: AuthUser | null) => void>();
const emit = () => listeners.forEach((l) => l(user));

export const mockAuthService: AuthService = {
  async sendCode(phoneE164) {
    await wait(700);
    if (phoneE164.endsWith('9999999999')) throw new AuthError('tooManyRequests');
    pendingPhone = phoneE164;
  },

  async confirmCode(code) {
    await wait(600);
    if (!pendingPhone) throw new AuthError('codeExpired');
    if (code !== MOCK_OTP) throw new AuthError('invalidCode');
    user = { uid: `mock-${pendingPhone}`, phoneNumber: pendingPhone, email: null, displayName: null };
    pendingPhone = null;
    emit();
  },

  async signInWithGoogle() {
    await wait(800);
    user = { uid: 'mock-google', phoneNumber: null, email: 'player@example.com', displayName: 'Test Player' };
    emit();
    return 'success';
  },

  onUserChanged(listener) {
    listeners.add(listener);
    listener(user);
    return () => listeners.delete(listener);
  },

  async getIdToken() {
    return user ? 'mock-id-token' : null;
  },

  async signOut() {
    user = null;
    emit();
  },
};
