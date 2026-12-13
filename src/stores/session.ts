import { create } from 'zustand';

import { auth, type AuthUser } from '@/lib/auth';

type SessionState = {
  /** false until the first auth state event arrives (Firebase restores the session asynchronously). */
  ready: boolean;
  user: AuthUser | null;
  /** E.164 number the OTP was sent to; drives the Verify screen. Not persisted. */
  pendingPhone: string | null;
  setPendingPhone: (phone: string | null) => void;
};

export const useSession = create<SessionState>()((set) => ({
  ready: false,
  user: null,
  pendingPhone: null,
  setPendingPhone: (pendingPhone) => set({ pendingPhone }),
}));

let unsubscribe: (() => void) | undefined;

/** Call once from the root layout. Idempotent (fast refresh safe). */
export function startSessionListener() {
  if (unsubscribe) return unsubscribe;
  unsubscribe = auth.onUserChanged((user) => useSession.setState({ user, ready: true }));
  return unsubscribe;
}
