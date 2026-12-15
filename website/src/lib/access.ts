'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { useLive } from '@/lib/live';
import { isOpenLocation } from '@/lib/location/catalog';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';

/**
 * signin   — only for signed-out visitors (signed-in users go to their next step)
 * profile  — needs a signed-in user
 * location — needs a finished profile
 * main     — needs profile + an open location (Home, Explore, venue, booking …)
 */
export type Stage = 'signin' | 'profile' | 'location' | 'main';

/** Redirects to the right page when the visitor isn't at this stage yet. `ready` is false while redirecting. */
export function useAccess(stage: Stage) {
  const router = useRouter();
  // Re-render after each live refresh: pages read the catalogue, rules and coupons it replaces.
  useLive((s) => s.version);
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const isAdmin = useLive((s) => s.isAdmin);

  const next = !user ? '/signin' : !profile ? '/profile' : !isOpenLocation(profile.locationId) ? '/location' : '/home';
  let redirect: string | null = null;
  // An admin (checked at sign-in) goes straight to the admin panel; "Switch to customer view" brings them back.
  if (stage === 'signin') redirect = user ? (isAdmin ? '/admin' : next) : null;
  else if (stage === 'profile') redirect = user ? null : '/signin';
  else if (stage === 'location') redirect = !user ? '/signin' : !profile ? '/profile' : null;
  else redirect = next === '/home' ? null : next;

  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  return { user, profile, ready: redirect === null };
}
