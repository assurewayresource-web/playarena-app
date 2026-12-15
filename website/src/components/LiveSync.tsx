'use client';

import { useEffect, useState, type ReactNode } from 'react';

import { FIREBASE_READY, LIVE } from '@/lib/backend/config';
import { firebaseReady } from '@/lib/backend/firebase';
import { refreshLive, startProfileSync, useLive } from '@/lib/live';
import { useSession } from '@/stores/session';

import { PageSkeleton } from './BrowserOnly';

/**
 * Loads venues, prices, rules, blocks, coupons and events before the first signed-in page renders (at most ~4 s,
 * then the bundled data is used, like the app's startup), and refreshes them whenever the tab comes back into view.
 */
export function LiveSync({ children }: { children: ReactNode }) {
  const ready = useLive((s) => s.ready);
  const [waited, setWaited] = useState(false);

  useEffect(() => {
    startProfileSync();
    let alive = true;
    const timer = setTimeout(() => alive && setWaited(true), 4000);
    (async () => {
      // A Google session from an earlier visit: Firebase must still have it, or the database would not know who this is.
      const user = useSession.getState().user;
      if (LIVE && user && !user.uid.startsWith('mock')) {
        const fb = FIREBASE_READY ? await firebaseReady() : null;
        if (!fb || fb.uid !== user.uid) useSession.getState().signOut();
      }
      await refreshLive(true);
    })();
    const onFocus = () => {
      if (document.visibilityState === 'visible') void refreshLive();
    };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  if (!ready && !waited) return <PageSkeleton />;
  return children;
}
