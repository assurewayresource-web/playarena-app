export type AuthUser = {
  /** Firebase UID — becomes profiles.id via auth.jwt()->>'sub' (§5.1). */
  uid: string;
  phoneNumber: string | null;
  email: string | null;
  displayName: string | null;
  /** A Firebase account with no phone or Google behind it (test phone sign-ins in dev builds). */
  anonymous?: boolean;
};

export type GoogleSignInResult = 'success' | 'cancelled';

export interface AuthService {
  /** Sends a 6-digit OTP to an E.164 number (+91XXXXXXXXXX). */
  sendCode(phoneE164: string): Promise<void>;
  /** Confirms the OTP for the most recent sendCode() call. */
  confirmCode(code: string): Promise<void>;
  signInWithGoogle(): Promise<GoogleSignInResult>;
  /** Creates a Firebase account with no identity (needs the Anonymous provider enabled in Firebase). Optional: mocks don't have it. */
  signInAnonymously?(): Promise<void>;
  /** Fires immediately with the current user, then on every change (incl. Android SMS auto-verify). */
  onUserChanged(listener: (user: AuthUser | null) => void): () => void;
  getIdToken(forceRefresh?: boolean): Promise<string | null>;
  signOut(): Promise<void>;
}

/** Normalised error codes the UI knows how to describe. */
export type AuthErrorCode =
  | 'invalidPhone'
  | 'invalidCode'
  | 'codeExpired'
  | 'tooManyRequests'
  | 'network'
  | 'playServices'
  | 'generic';

export class AuthError extends Error {
  constructor(
    public readonly code: AuthErrorCode,
    cause?: unknown,
  ) {
    super(code, { cause });
    this.name = 'AuthError';
  }
}
