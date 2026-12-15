import { create } from 'zustand';

import { restoreProfile } from '@/features/profile/sync';
import { refreshAdmin } from '@/stores/admin';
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

/**
 * Call from the root layout's effect and return the result as its cleanup.
 * No "already started" guard: Android can recreate the activity while the JS runtime lives on, and a
 * guard left over from the old root would stop the new one subscribing (sign-in then never navigates).
 */
export function startSessionListener() {
  let latest = 0;
  return auth.onUserChanged((user) => {
    const turn = ++latest;
    const publish = () => {
      // A newer sign-in or sign-out may have arrived while the profile was loading.
      if (turn === latest) useSession.setState({ user, ready: true });
    };
    if (user) void restoreProfile(user.uid).finally(publish);
    else publish();
    void refreshAdmin(user?.uid);
  });
}
