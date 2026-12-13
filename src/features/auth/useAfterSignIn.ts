import { router } from 'expo-router';
import { useEffect } from 'react';

import { routeForUser } from '@/stores/profile';
import { useSession } from '@/stores/session';

/**
 * Leaves the auth screens as soon as Firebase reports a user — whether from a typed OTP,
 * Android SMS auto-verification (no code entry at all) or Google sign-in.
 *
 * New users go to profile setup (screen 6); returning users skip it.
 * TODO(backend): call the `set-role-claim` Edge Function + getIdToken(true) here (§5.1 step 4).
 */
export function useAfterSignIn() {
  const user = useSession((s) => s.user);
  useEffect(() => {
    if (!user) return;
    useSession.getState().setPendingPhone(null);
    router.replace(routeForUser(user.uid));
  }, [user]);
}
