import { Suspense } from 'react';

import { BrowserOnly, PageSkeleton } from '@/components/BrowserOnly';
import { SiteHeader } from '@/components/SiteHeader';

/** Sign in, Create profile and Location: top bar without section links. */
export default function SetupLayout({ children }: LayoutProps<'/'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BrowserOnly>
        <SiteHeader minimal />
        <main className="min-h-[calc(100dvh-68px)] bg-bg3">{children}</main>
      </BrowserOnly>
    </Suspense>
  );
}
