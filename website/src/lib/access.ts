'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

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
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));

  const next = !user ? '/signin' : !profile ? '/profile' : !isOpenLocation(profile.locationId) ? '/location' : '/home';
  let redirect: string | null = null;
  if (stage === 'signin') redirect = user ? next : null;
  else if (stage === 'profile') redirect = user ? null : '/signin';
  else if (stage === 'location') redirect = !user ? '/signin' : !profile ? '/profile' : null;
  else redirect = next === '/home' ? null : next;

  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  return { user, profile, ready: redirect === null };
}
