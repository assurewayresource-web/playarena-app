'use client';

import { use, type ReactNode } from 'react';
import { browser } from 'react-dom';

/**
 * Pages after sign-in read the session, profile and hold from browser storage, so they render only in the
 * browser (Next.js SPA guide: `use(browser())` inside <Suspense>). The server sends the <PageSkeleton>.
 * TODO(backend): once sessions are server-verified (Firebase ID token cookie), render these on the server.
 */
export function BrowserOnly({ children }: { children: ReactNode }) {
  use(browser('Signed-in pages read the session and profile from localStorage.'));
  return children;
}

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="h-16 border-b border-line md:h-[68px]" />
      <div className="mx-auto max-w-[1280px] space-y-4 px-4 py-8 md:px-8">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-bg2" />
        <div className="h-40 animate-pulse rounded-2xl bg-bg2" />
        <div className="h-40 animate-pulse rounded-2xl bg-bg2" />
      </div>
    </div>
  );
}
